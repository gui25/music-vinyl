const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const { fileURLToPath } = require('url');

const MAX_LOCAL_ART_BYTES = 5 * 1024 * 1024;

function runExec(cmd, args, timeoutMs = 1500) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      resolve(value);
    };

    let fallbackTimer = setTimeout(() => finish(null), timeoutMs + 250);
    if (typeof fallbackTimer.unref === 'function') {
      fallbackTimer.unref();
    }

    try {
      execFile(cmd, args, { timeout: timeoutMs }, (err, stdout) => {
        if (err) {
          finish(null);
        } else {
          finish((stdout || '').trim());
        }
      });
    } catch {
      finish(null);
    }
  });
}

class PlatformBridge {
  constructor(onEvent) {
    this.onEvent = onEvent;
    this.platform = process.platform;
    this.timer = null;
    this.followUpTimer = null;
    this.stopped = false;
    this.polling = false;
    this.pollEpoch = 0;
    this.lastDigest = '';
    this.lastArtUrl = '';
    this.cachedArtDataUri = null;
    this.lastAppId = 'Spotify';
  }

  start() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.followUpTimer) {
      clearTimeout(this.followUpTimer);
      this.followUpTimer = null;
    }
    this.stopped = false;
    this.polling = false;
    this.pollEpoch += 1;
    this.onEvent({ type: 'ready', audioPort: 0 });
    void this.poll();
    this.timer = setInterval(() => {
      void this.poll();
    }, 1200);
  }

  stop() {
    this.stopped = true;
    this.polling = false;
    this.pollEpoch += 1;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.followUpTimer) {
      clearTimeout(this.followUpTimer);
      this.followUpTimer = null;
    }
  }

  scheduleFollowUpPoll(delayMs = 80) {
    if (this.stopped) return;
    if (this.followUpTimer) {
      clearTimeout(this.followUpTimer);
      this.followUpTimer = null;
    }
    this.followUpTimer = setTimeout(() => {
      this.followUpTimer = null;
      void this.poll();
    }, delayMs);
    if (typeof this.followUpTimer.unref === 'function') {
      this.followUpTimer.unref();
    }
  }

  async poll() {
    if (this.stopped || this.polling) return;
    const epoch = this.pollEpoch;
    this.polling = true;
    try {
      if (this.platform === 'darwin') {
        await this.pollMac();
      } else if (this.platform === 'linux') {
        await this.pollLinux();
      }
    } catch (err) {
      if (!this.stopped) {
        console.error('[platform-bridge] Poll error:', err);
      }
    } finally {
      if (this.pollEpoch === epoch) {
        this.polling = false;
      }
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
    if (this.stopped) return;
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
    if (appId === 'Music' || appId === 'Spotify') {
      this.lastAppId = appId;
    }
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
    if (this.stopped) return;

    if (!raw) {
      this.lastArtUrl = '';
      this.cachedArtDataUri = null;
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
    if (!artUrl) {
      if (this.lastArtUrl || this.cachedArtDataUri !== null) {
        thumbOut = null;
      }
      this.lastArtUrl = '';
      this.cachedArtDataUri = null;
    } else if (artUrl !== this.lastArtUrl) {
      this.lastArtUrl = artUrl;
      this.cachedArtDataUri = await this.loadLocalArt(artUrl);
      if (this.stopped) return;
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

  async loadLocalArt(artUrl) {
    try {
      if (typeof artUrl !== 'string' || !artUrl.startsWith('file://')) {
        return null;
      }
      const filePath = fileURLToPath(artUrl);
      const stat = await fs.promises.stat(filePath);
      if (!stat.isFile() || stat.size <= 0 || stat.size > MAX_LOCAL_ART_BYTES) {
        return null;
      }
      const ext = path.extname(filePath).toLowerCase();
      let mime;
      switch (ext) {
        case '.jpg':
        case '.jpeg':
          mime = 'image/jpeg';
          break;
        case '.webp':
          mime = 'image/webp';
          break;
        case '.gif':
          mime = 'image/gif';
          break;
        case '.bmp':
          mime = 'image/bmp';
          break;
        case '.avif':
          mime = 'image/avif';
          break;
        case '.png':
        default:
          mime = 'image/png';
          break;
      }
      const buf = await fs.promises.readFile(filePath);
      return `data:${mime};base64,${buf.toString('base64')}`;
    } catch {
      return null;
    }
  }

  emitIfChanged(state) {
    if (this.stopped) return;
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
      this.scheduleFollowUpPoll(80);
      return;
    }

    if (this.platform === 'darwin') {
      const targetApp = this.lastAppId === 'Music' ? 'Music' : 'Spotify';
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
        this.scheduleFollowUpPoll(80);
      }
    }
  }
}

module.exports = { PlatformBridge };
