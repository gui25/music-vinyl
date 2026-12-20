const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

function runExec(cmd, args, timeoutMs = 1500) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: timeoutMs }, (err, stdout) => {
      if (err) {
        resolve(null);
      } else {
        resolve((stdout || '').trim());
      }
    });
  });
}

class PlatformBridge {
  constructor(onEvent) {
    this.onEvent = onEvent;
    this.platform = process.platform;
    this.timer = null;
    this.stopped = false;
    this.lastDigest = '';
    this.lastArtUrl = '';
    this.cachedArtDataUri = null;
  }

  start() {
    this.onEvent({ type: 'ready', audioPort: 0 });
    this.poll();
    this.timer = setInterval(() => this.poll(), 1200);
  }

  stop() {
    this.stopped = true;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async poll() {
    if (this.stopped) return;
    if (this.platform === 'darwin') {
      await this.pollMac();
    } else if (this.platform === 'linux') {
      await this.pollLinux();
    }
  }

  async pollMac() {
    const script = `
      set outText to "NONE"
      if application "Spotify" is running then
        tell application "Spotify"
          if player state is playing or player state is paused then
            set st to "Paused"
            if player state is playing then set st to "Playing"
            set posSec to player position
            set durSec to (duration of current track) / 1000
            set trk to name of current track
            set art to artist of current track
            set alb to album of current track
            set outText to "Spotify" & "|||" & st & "|||" & trk & "|||" & art & "|||" & alb & "|||" & posSec & "|||" & durSec
          end if
        end tell
      end if
      if outText is "NONE" and application "Music" is running then
        tell application "Music"
          if player state is playing or player state is paused then
            set st to "Paused"
            if player state is playing then set st to "Playing"
            set posSec to player position
            set durSec to duration of current track
            set trk to name of current track
            set art to artist of current track
            set alb to album of current track
            set outText to "Music" & "|||" & st & "|||" & trk & "|||" & art & "|||" & alb & "|||" & posSec & "|||" & durSec
          end if
        end tell
      end if
      return outText
    `;

    const raw = await runExec('osascript', ['-e', script]);
    if (!raw || raw === 'NONE') {
      this.emitIfChanged({
        type: 'media_state',
        hasSession: false,
        appId: null,
        title: '',
        artist: '',
        album: '',
        status: 'Stopped',
        positionSec: 0,
        durationSec: 0,
        playbackRate: 1,
        lastUpdatedUnixMs: Date.now(),
        thumbnailHash: '',
        thumbnail: null,
        sessions: []
      });
      return;
    }

    const parts = raw.split('|||');
    if (parts.length < 7) return;
    const [appId, status, title, artist, album, posStr, durStr] = parts;
    const positionSec = parseFloat(posStr) || 0;
    const durationSec = parseFloat(durStr) || 0;

    this.emitIfChanged({
      type: 'media_state',
      hasSession: true,
      appId,
      title,
      artist,
      album,
      status,
      positionSec,
      durationSec,
      playbackRate: 1,
      lastUpdatedUnixMs: Date.now(),
      thumbnailHash: `${appId}|${title}`,
      thumbnail: null,
      sessions: [{ appId, title, artist, status }]
    });
  }

  async pollLinux() {
    const raw = await runExec('playerctl', [
      'metadata',
      '--format',
      '{{playerName}}|||{{status}}|||{{title}}|||{{artist}}|||{{album}}|||{{position}}|||{{mpris:length}}|||{{mpris:artUrl}}'
    ]);

    if (!raw) {
      this.emitIfChanged({
        type: 'media_state',
        hasSession: false,
        appId: null,
        title: '',
        artist: '',
        album: '',
        status: 'Stopped',
        positionSec: 0,
        durationSec: 0,
        playbackRate: 1,
        lastUpdatedUnixMs: Date.now(),
        thumbnailHash: '',
        thumbnail: null,
        sessions: []
      });
      return;
    }

    const parts = raw.split('|||');
    if (parts.length < 8) return;
    const [appId, statusRaw, title, artist, album, posUs, lenUs, artUrl] = parts;
    const status = statusRaw === 'Playing' ? 'Playing' : statusRaw === 'Paused' ? 'Paused' : 'Stopped';
    const positionSec = (parseFloat(posUs) || 0) / 1e6;
    const durationSec = (parseFloat(lenUs) || 0) / 1e6;

    let thumbOut;
    if (artUrl && artUrl !== this.lastArtUrl) {
      this.lastArtUrl = artUrl;
      this.cachedArtDataUri = this.loadLocalArt(artUrl);
      thumbOut = this.cachedArtDataUri;
    }

    const payload = {
      type: 'media_state',
      hasSession: true,
      appId,
      title,
      artist,
      album,
      status,
      positionSec,
      durationSec,
      playbackRate: 1,
      lastUpdatedUnixMs: Date.now(),
      thumbnailHash: artUrl || `${appId}|${title}`,
      sessions: [{ appId, title, artist, status }]
    };

    if (thumbOut !== undefined) {
      payload.thumbnail = thumbOut;
    }

    this.emitIfChanged(payload);
  }

  loadLocalArt(artUrl) {
    try {
      if (artUrl.startsWith('file://')) {
        const filePath = decodeURIComponent(artUrl.replace('file://', ''));
        if (fs.existsSync(filePath)) {
          const ext = path.extname(filePath).toLowerCase();
          const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
          const b64 = fs.readFileSync(filePath).toString('base64');
          return `data:${mime};base64,${b64}`;
        }
      }
    } catch {}
    return null;
  }

  emitIfChanged(state) {
    const digest = `${state.hasSession}|${state.appId}|${state.status}|${state.title}|${Math.round(state.positionSec || 0)}`;
    if (digest === this.lastDigest && !Object.prototype.hasOwnProperty.call(state, 'thumbnail')) {
      return;
    }
    this.lastDigest = digest;
    this.onEvent(state);
  }

  async sendCommand(cmdObj) {
    if (!cmdObj || !cmdObj.cmd) return;
    const cmd = cmdObj.cmd;

    if (this.platform === 'linux') {
      switch (cmd) {
        case 'play': await runExec('playerctl', ['play']); break;
        case 'pause': await runExec('playerctl', ['pause']); break;
        case 'toggle': await runExec('playerctl', ['play-pause']); break;
        case 'next': await runExec('playerctl', ['next']); break;
        case 'prev': await runExec('playerctl', ['previous']); break;
        case 'seek':
        case 'seek_and_resume':
          if (typeof cmdObj.positionSec === 'number') {
            await runExec('playerctl', ['position', String(Math.max(0, cmdObj.positionSec))]);
          }
          if (cmd === 'seek_and_resume' && cmdObj.resume) {
            await runExec('playerctl', ['play']);
          }
          break;
      }
      setTimeout(() => void this.pollLinux(), 80);
      return;
    }

    if (this.platform === 'darwin') {
      const targetApp = 'Spotify';
      let appleCmd = '';
      switch (cmd) {
        case 'play': appleCmd = `tell application "${targetApp}" to play`; break;
        case 'pause': appleCmd = `tell application "${targetApp}" to pause`; break;
        case 'toggle': appleCmd = `tell application "${targetApp}" to playpause`; break;
        case 'next': appleCmd = `tell application "${targetApp}" to next track`; break;
        case 'prev': appleCmd = `tell application "${targetApp}" to previous track`; break;
        case 'seek':
        case 'seek_and_resume':
          if (typeof cmdObj.positionSec === 'number') {
            appleCmd = `tell application "${targetApp}" to set player position to ${Math.max(0, cmdObj.positionSec)}`;
            if (cmd === 'seek_and_resume' && cmdObj.resume) {
              appleCmd += `\ntell application "${targetApp}" to play`;
            }
          }
          break;
      }
      if (appleCmd) {
        await runExec('osascript', ['-e', appleCmd]);
        setTimeout(() => void this.pollMac(), 80);
      }
    }
  }
}

module.exports = { PlatformBridge };
