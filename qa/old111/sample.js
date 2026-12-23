'use strict';
(() => {
  const ENDPOINT = 'https://us-central1-mathgen--app.cloudfunctions.net/studyBuddySample';
  const $ = id => document.getElementById(id);
  const subject = new URLSearchParams(location.search).get('subject') === 'science' ? 'science' : 'math';
  const state = { token: '', pdf: null, page: 1, ink: new Map(), history: [], asking: false, rendering: false, generation: 0, pc: null, stream: null, channel: null, audio: null, sessionId: '', phase: 'idle', voiceUsed: false, muted: false, transcript: '', timer: null, controller: null, delegated: new Set(), startup: null, pending: null, rescue: null, rescueId: '', startSent: false, finished: false, wake: null };
  const LISTENING = 'Listening — ask a question or interrupt at any time.', MUTED = 'Microphone muted. You can still hear your tutor.';
  const FINISHED = 'You have finished this sample lesson. Contact us to try a full lesson.';
  const RESCUE_MS = 2000, TOO_LONG_MS = 25000;
  // A listener's noises are not a new question. The same rule as LIVE_BACKCHANNEL_RE in index.html (a test holds the two together).
  const BACKCHANNEL = /^(?:(?:u+h+|u+m+|e+r+m?|a+h+|o+h+|orh+|h+m+|m+|mhm|mm[- ]?hmm|uh[- ]?huh|okay|ok|kay|alright|all right|right|yes|yeah|yep|yup|ya|yah|sure|can|lah|lor|leh|got it|i see|i understand|understood|cool|please|thanks|thank you|嗯|哦|噢|好的?|好吧|对|對|是的?|可以|明白|谢谢|謝謝)(?:[\s,.!…。，！、]+|$|(?=[\u4e00-\u9fff])))+$/i;
  const isNoise = text => { const plain = String(text || '').replace(/^[\s,.!…。，！、]+/, ''); return !plain || BACKCHANNEL.test(plain); };
  const canvas = $('pdfCanvas'), ink = $('inkCanvas');
  let stroke = null;
  function status(text) { $('liveStatus').textContent = text; }
  function bubble(text, kind = 'buddy') { const node = document.createElement('div'); node.className = 'message ' + kind; node.textContent = text; $('conversation').appendChild(node); while ($('conversation').children.length > 30) $('conversation').firstChild.remove(); node.scrollIntoView({ block: 'nearest' }); return node; }
  async function request(body, signal, keepalive = false) {
    // Words of ours only: a browser's own "Failed to fetch" means nothing to a visitor.
    let response;
    try { response = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': keepalive ? 'text/plain;charset=UTF-8' : 'application/json' }, body: JSON.stringify({ ...body, token: state.token, subject }), signal: signal || AbortSignal.timeout(100000), keepalive }); }
    catch (error) { if (signal?.aborted) throw error; throw new Error(error.name === 'TimeoutError' ? 'That took too long. Please try again.' : 'No connection. Check the wifi and try again.'); }
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { if (result.error?.code === 'voice_trial_used') state.voiceUsed = true; if (result.error?.code === 'question_trial_used') state.finished = true; throw new Error(result.error?.message || 'The sample tutor is unavailable just now.'); }
    return result;
  }
  function controls() { const active = state.phase !== 'idle'; $('start').hidden = active || state.voiceUsed; $('start').disabled = !state.pdf || !$('liveEnabled').checked; $('liveEnabled').parentNode.hidden = !active && state.voiceUsed; $('stop').hidden = !active; $('mute').hidden = state.phase !== 'live'; $('mute').textContent = state.muted ? 'Unmute microphone' : 'Mute microphone'; }
  function paintInk() {
    const ctx = ink.getContext('2d'); ctx.clearRect(0, 0, ink.width, ink.height);
    for (const line of state.ink.get(state.page) || []) {
      ctx.strokeStyle = line.tool === 'highlighter' ? 'rgba(251,196,39,.35)' : '#176b50'; ctx.lineWidth = line.tool === 'highlighter' ? 18 : 2.8; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath();
      line.points.forEach((p, i) => { const x = p.x * ink.width, y = p.y * ink.height; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
    }
  }
  async function render() {
    if (state.rendering) return; state.rendering = true;
    $('previous').disabled = $('next').disabled = true;
    try { const page = await state.pdf.getPage(state.page), viewport = page.getViewport({ scale: 1.4 }); canvas.width = ink.width = Math.round(viewport.width); canvas.height = ink.height = Math.round(viewport.height); await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise; paintInk(); $('pageLabel').textContent = 'Page ' + state.page + ' of ' + state.pdf.numPages; }
    finally { state.rendering = false; $('previous').disabled = state.page === 1; $('next').disabled = state.page === state.pdf.numPages; }
  }
  function point(event) { const rect = ink.getBoundingClientRect(); return { x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) }; }
  ink.addEventListener('pointerdown', event => { if (state.rendering || event.button !== 0) return; ink.setPointerCapture(event.pointerId); stroke = { tool: $('tool').value, points: [point(event)] }; const lines = state.ink.get(state.page) || []; if (lines.length >= 300) lines.shift(); lines.push(stroke); state.ink.set(state.page, lines); });
  ink.addEventListener('pointermove', event => { if (!stroke) return; if (stroke.points.length < 4000) stroke.points.push(point(event)); paintInk(); });
  ink.addEventListener('pointerup', () => { if (stroke?.points.length === 1) { const p = stroke.points[0]; stroke.points.push({ x: p.x + .001, y: p.y + .001 }); paintInk(); } stroke = null; });
  ink.addEventListener('pointercancel', () => { stroke = null; });
  $('undo').onclick = () => { (state.ink.get(state.page) || []).pop(); paintInk(); };
  $('clear').onclick = () => { state.ink.delete(state.page); paintInk(); };
  $('previous').onclick = () => { if (!state.rendering && state.page > 1) { state.page--; render(); } };
  $('next').onclick = () => { if (!state.rendering && state.page < state.pdf.numPages) { state.page++; render(); } };
  function snapshot() { const shot = document.createElement('canvas'); const scale = Math.min(1, 1000 / canvas.width); shot.width = Math.round(canvas.width * scale); shot.height = Math.round(canvas.height * scale); const ctx = shot.getContext('2d'); ctx.drawImage(canvas, 0, 0, shot.width, shot.height); ctx.drawImage(ink, 0, 0, shot.width, shot.height); return shot.toDataURL('image/jpeg', .65); }
  function cleanReply(text) { return String(text || '').replace(/\[\[focus[^\]]*\]\]/g, '').trim(); }
  async function teach(message, signal) { while (state.rendering) { if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError'); await new Promise(resolve => setTimeout(resolve, 25)); } const result = await request({ action: 'ask', message, page: state.page, image: snapshot(), working: $('working').value, history: state.history.slice(-6) }, signal); return cleanReply(result.text); }
  async function ask(message) {
    if (state.asking || !state.pdf) return; state.asking = true;      // (a page still being drawn is waited for in `teach`) $('ask').disabled = $('hint').disabled = $('check').disabled = true;
    bubble(message, 'student'); const pending = bubble('Thinking…');
    try { const text = await teach(message); pending.textContent = text; state.history.push({ role: 'student', text: message }, { role: 'buddy', text }); state.history = state.history.slice(-6); }
    catch (error) { pending.classList.add('error'); pending.textContent = error.message; }
    finally { state.asking = false; $('ask').disabled = $('hint').disabled = $('check').disabled = false; }
  }
  $('askForm').onsubmit = event => { event.preventDefault(); const text = $('question').value.trim(); if (text && !state.asking && state.pdf) { $('question').value = ''; ask(text); } };
  $('hint').onclick = () => ask('Give me one small hint for the question on this page.');
  $('check').onclick = () => ask('Check my visible working and tell me one thing to improve. Ask me which question if it is unclear.');
  function send(event) { if (state.channel?.readyState === 'open') state.channel.send(JSON.stringify(event)); }
  function endLive(text = 'Your microphone is off. You can continue with the text tutor.') {
    // One voice trial to a visit, so what is over is not offered again.
    if (state.voiceUsed) text = 'Your voice trial has ended and your microphone is off. You can continue with the text tutor below.';
    if (state.finished) text = FINISHED + ' Your microphone is off.';
    state.generation++; clearTimeout(state.timer); clearTimeout(state.startup); state.controller?.abort(); state.controller = state.pending = null; dropRescue(); wakeDrop();
    const sessionId = state.sessionId, startSent = state.startSent; state.sessionId = ''; state.startSent = false; state.phase = 'idle'; state.delegated.clear();
    send({ type: 'session.close' }); if (state.channel) { state.channel.onclose = null; state.channel.close(); } if (state.pc) { state.pc.onconnectionstatechange = null; state.pc.close(); } if (state.audio) state.audio.onpause = null; state.stream?.getTracks().forEach(track => { track.onended = track.onmute = track.onunmute = null; track.stop(); }); state.audio?.remove(); state.pc = state.stream = state.channel = state.audio = null; $('play').hidden = true;
    if (sessionId) request({ action: 'stop', sessionId }, undefined, true).catch(() => {});
    // Closed while the call was being made: its name never came, so the server is told to end whatever this visit was given.
    else if (startSent) request({ action: 'stop', pending: true }, undefined, true).catch(() => {});
    status(text); controls();
  }
  // What the lesson is doing now, for when a passing message has passed.
  function nowText() { return state.pending ? 'Thinking…' : state.muted ? MUTED : LISTENING; }
  function dropRescue() { clearTimeout(state.rescue); state.rescue = null; state.rescueId = ''; }
  /* A question that was handed over and not answered goes back in front of what is
     said next, so that whoever answers it has all of it. */
  function takeBack() {
    const asked = state.pending; if (!asked) return '';
    state.pending = null; asked.controller.abort(); state.transcript = asked.said + state.transcript; return asked.id;
  }
  /* 🛟 The voice can hand a question over in the middle of the sentence. The rest of
     it stops that check, and a new request normally follows. When none does, the
     visitor heard nothing at all, so the whole question is asked under the old one. */
  function rescueLater(id, generation) {
    clearTimeout(state.rescue); state.rescueId = id;
    state.rescue = setTimeout(() => { dropRescue(); if (generation === state.generation && state.phase === 'live' && !state.pending) delegation(id, generation, true); }, RESCUE_MS);
  }
  function heard(text, generation) {
    const noise = isNoise(text), stopped = noise ? '' : takeBack();
    state.transcript = (state.transcript + text).slice(-2000);
    if (stopped || (!noise && state.rescueId)) rescueLater(stopped || state.rescueId, generation);   // still talking
  }
  async function delegation(id, generation, again) {
    if (!again && state.delegated.has(id)) return; state.delegated.add(id); takeBack(); dropRescue();
    const controller = state.controller = new AbortController(), said = state.transcript.slice(-1000), asked = state.pending = { id, said, controller };
    const message = said.trim() || 'Help me with the visible worksheet question one step at a time.'; state.transcript = ''; status('Thinking…');
    const over = () => generation !== state.generation || state.pending !== asked;
    const say = content => send({ type: 'session.commentary.append', delegation_id: id, content });
    const slow = setTimeout(() => { if (over()) return; state.pending = null; controller.abort(); say('This is taking too long. Please ask me again.'); status('That took too long. Ask again, or type your question below.'); }, TOO_LONG_MS);
    send({ type: 'session.thinking.append', delegation_id: id, content: 'The worksheet tutor is checking the current page and student working. Wait silently for its teaching result.' });
    try { const text = await teach(message, controller.signal); if (over()) return; state.pending = null; bubble(text); state.history.push({ role: 'student', text: message }, { role: 'buddy', text }); state.history = state.history.slice(-6); say(text); status(nowText()); }
    catch (error) {
      if (over()) return; state.pending = null;
      if (!state.finished) { say('I could not check the worksheet just now. Please try the text tutor.'); status(error.message); return; }
      // The questions are used up, by voice and by typing: said, and then the call is not left running for nothing.
      say('That is the end of this sample lesson. Thank you for trying it.'); status(FINISHED);
      clearTimeout(state.timer); state.timer = setTimeout(() => { if (generation === state.generation) endLive(); }, 12000);
    } finally { clearTimeout(slow); }
  }
  // A phone left on the table goes dark in the middle of a conversation. Asked for again when the page is looked at again.
  async function wakeHold() {
    if (state.phase !== 'live' || state.wake || !navigator.wakeLock?.request) return;
    try { const lock = await navigator.wakeLock.request('screen'); if (state.phase !== 'live' || state.wake) { lock.release?.().catch(() => {}); return; } state.wake = lock; lock.addEventListener?.('release', () => { if (state.wake === lock) state.wake = null; }); } catch { /* the lesson goes on without it */ }
  }
  function wakeDrop() { const lock = state.wake; state.wake = null; try { lock?.release?.()?.catch?.(() => {}); } catch { /* already gone */ } }
  async function playAudio() {
    const audio = state.audio; if (!audio) return;
    try { await audio.play(); if (audio !== state.audio) return; const blocked = !$('play').hidden; $('play').hidden = true; if (blocked && state.phase === 'live') status(nowText()); }
    catch { if (audio !== state.audio) return; $('play').hidden = false; status('Tap Enable tutor audio to hear your tutor.'); }
  }
  async function startLive() {
    if (state.phase !== 'idle' || state.voiceUsed || !state.pdf || !$('liveEnabled').checked) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) { status('Use the text tutor below, or open this page in a browser with microphone support.'); return; }
    const generation = ++state.generation; state.phase = 'connecting'; state.muted = false; state.transcript = ''; controls(); status('Allow your microphone to start the conversation…');
    state.startup = setTimeout(() => { if (generation === state.generation) endLive('The connection timed out. Tap Start live tutor to retry.'); }, 60000);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (generation !== state.generation) { stream.getTracks().forEach(track => track.stop()); return; } state.stream = stream;
      stream.getTracks().forEach(track => { track.onended = () => { if (generation === state.generation) endLive('The microphone was disconnected.'); };
        track.onmute = () => { if (generation === state.generation && state.phase === 'live' && !state.muted) status('Your microphone was interrupted. Close any other app that is using it, or type below.'); };
        track.onunmute = () => { if (generation === state.generation && state.phase === 'live') status(nowText()); }; });
      const pc = state.pc = new RTCPeerConnection(); state.audio = document.createElement('audio'); state.audio.autoplay = true; state.audio.setAttribute('playsinline', ''); state.audio.onpause = () => { if (generation === state.generation && state.audio?.srcObject && $('play').hidden) { $('play').hidden = false; status('Tap Enable tutor audio to hear your tutor.'); } }; $('audioHost').appendChild(state.audio);
      pc.ontrack = event => { if (generation !== state.generation) return; state.audio.srcObject = event.streams[0] || new MediaStream([event.track]); playAudio(); };
      stream.getTracks().forEach(track => pc.addTrack(track, stream)); const channel = state.channel = pc.createDataChannel('oai-events');
      channel.onclose = () => { if (generation === state.generation) endLive('The conversation ended. Your microphone is off.'); };
      pc.onconnectionstatechange = () => { if (generation === state.generation && ['failed', 'closed'].includes(pc.connectionState)) endLive('The audio connection was lost. You can use the text tutor.'); };
      channel.onmessage = event => {
        if (generation !== state.generation) return; let data; try { data = JSON.parse(event.data); } catch { return; }
        if (data.type === 'session.started') { state.phase = 'live'; clearTimeout(state.startup); controls(); status(nowText()); wakeHold(); }
        else if (data.type === 'session.input_transcript.delta' && typeof data.delta === 'string') heard(data.delta.slice(0, 2000), generation);
        else if (data.type === 'session.delegation.created' && data.delegation?.target === 'client' && data.delegation.id) delegation(data.delegation.id, generation);
        else if (data.type === 'session.closed') endLive('The conversation ended. Your microphone is off.');
        else if (data.type === 'error') status('The tutor could not complete that response. Please try the text tutor.');
      };
      await pc.setLocalDescription(await pc.createOffer());
      if (pc.iceGatheringState !== 'complete') await new Promise(resolve => { const timer = setTimeout(done, 5000); function done() { clearTimeout(timer); pc.removeEventListener('icegatheringstatechange', changed); resolve(); } function changed() { if (pc.iceGatheringState === 'complete') done(); } pc.addEventListener('icegatheringstatechange', changed); });
      if (generation !== state.generation) return;
      state.startSent = true;
      const answer = await request({ action: 'start', sdp: pc.localDescription.sdp });
      if (generation !== state.generation) { request({ action: 'stop', sessionId: answer.sessionId }, undefined, true).catch(() => {}); return; }
      state.voiceUsed = true; state.startSent = false; state.sessionId = answer.sessionId;
      // How long, not until when: a device's clock can be an hour out, and the trial ended before it began or never ended.
      const seconds = Number(answer.maxDurationSeconds); state.timer = setTimeout(() => endLive('Your voice trial has ended. Continue with the text tutor below.'), (seconds >= 1 ? Math.min(seconds, 900) : 300) * 1000); await pc.setRemoteDescription({ type: 'answer', sdp: answer.sdp });
    } catch (error) { if (generation === state.generation) endLive(error.name === 'NotAllowedError' ? 'Microphone permission is needed for live tutoring. Tap Start live tutor when you are ready, or type below.' : error.message || 'Live tutoring could not start. Try the text tutor below.'); }
  }
  $('start').onclick = startLive; $('stop').onclick = () => endLive(); $('play').onclick = playAudio;
  $('mute').onclick = () => { state.muted = !state.muted; state.stream?.getAudioTracks().forEach(track => { track.enabled = !state.muted; }); status(nowText()); controls(); };
  $('liveEnabled').onchange = () => { $('liveEnabled').checked ? startLive() : endLive(); controls(); };
  addEventListener('pagehide', () => endLive());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wakeHold(); });
  async function boot() {
    $('subjectLabel').textContent = (subject === 'science' ? 'Science' : 'Maths') + ' · Study Buddy';
    try {
      const result = await request({ action: 'initialize' }); state.token = result.token; $('title').textContent = result.worksheet.title;
      if (!window.pdfjsLib) throw new Error('The PDF reader could not load. Refresh this page to try again.'); pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      state.pdf = await pdfjsLib.getDocument({ url: result.worksheet.pdfUrl, withCredentials: false, isEvalSupported: false, cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/', cMapPacked: true, standardFontDataUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/standard_fonts/' }).promise.catch(error => { console.warn(error); throw new Error('The sample worksheet could not be loaded. Check the connection and refresh this page.'); }); if (state.pdf.numPages > 30) throw new Error('Choose a sample worksheet with at most 30 pages.');
      $('workspace').hidden = false; await render(); $('notice').textContent = 'Write on the worksheet, ask for a hint, or talk with your tutor.'; bubble('Choose a question and have a go. I can help you with one step at a time.'); controls(); startLive();
    } catch (error) { $('notice').textContent = error.message; status('The sample worksheet is not ready yet.'); }
  }
  boot();
})();
