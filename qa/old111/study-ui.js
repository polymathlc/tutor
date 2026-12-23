// Loaded only after the verified release check. Keep the existing controls
// and listeners outside Live. The previous Live panel is always idle at sign-in.
function installStudyInterface(mode) {
  'use strict';
  if (!interfaceRelease.enabled()) return false;
  // The same supplied mark as the portal, without a dependency on Dropbox.
  const logo = document.querySelector('.brandLogo');
  if (logo) logo.src = 'assets/polymath-learning-centre-320.png';
  const subtitle = document.querySelector('.brandSub');
  if (mode === 'owner' && subtitle?.firstChild?.nodeType === Node.TEXT_NODE) {
    subtitle.firstChild.textContent = 'Private preview · ';
  }
  studyHeaderTools(mode);
  const controls = [
    ['#peopleBtn', '', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="9" cy="7" r="4"/><path d="M2 21v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v2 M16 4a4 4 0 0 1 0 7 M18 14q4 1 4 7"/></svg>People'],
    ['#notesBtn', '', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="3" width="15" height="18" rx="2"/><path d="M3 8h4 M3 16h4 M11 8h5 M11 12h5 M11 16h3"/></svg>Notes'],
    ['#mistakesBtn', '', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 6C8 4 4 4 2 5v14c3-1 6-1 10 1 4-2 7-2 10-1V5c-3-1-6-1-10 1v14"/></svg>Mistakes'],
    ['#appsBtn', '', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z"/></svg>Apps'],
    ['#backBtn', 'Back to my worksheets', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 12H4L11 5 M4 12l7 7"/></svg>'],
    ['#filesBtn', 'My worksheets', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 18V6a2 2 0 0 1 2-2h5l3 3h6q2 0 2 2v9q0 2-2 2H5q-2 0-2-2z M3 10h18"/></svg>'],
    ['#wsTop [data-tool="pen"]', 'Pen', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 20l4-1 12-12a2.8 2.8 0 0 0-4-4L4 15l-1 5z M14 5l5 5"/></svg>'],
    ['#wsTop [data-tool="highlight"]', 'Highlighter (H)', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 13l5 5 10-10-5-5z M7 14l-4 4 3 1 3-3 M3 21h9"/></svg>'],
    ['#wsTop [data-tool="text"]', 'Type an answer (T)', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 7V4h16v3 M12 4v16 M8 20h8"/></svg>'],
    ['#wsTop [data-tool="line"]', 'Line (L)', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 19L19 5"/></svg>'],
    ['#wsTop [data-tool="arrow"]', 'Arrow (A)', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 19L19 5H8m11 0v11"/></svg>'],
    ['#wsTop [data-tool="rect"]', 'Box (R)', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 5h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V7q0-2 2-2z"/></svg>'],
    ['#wsTop [data-tool="ellipse"]', 'Circle (O)', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0"/></svg>'],
    ['#wsTop [data-tool="select"]', 'Select and move (V)', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 3l6 17 3-7 7-3z M14 14l6 6"/></svg>'],
    ['#wsTop [data-tool="hint"]', 'Ask for a hint', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 17h6c0-4 4-4 4-9a7 7 0 0 0-14 0c0 5 4 5 4 9z M10 21h4"/></svg>'],
    ['.bTab[data-bpane="hints"]', '', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 17h6c0-4 4-4 4-9a7 7 0 0 0-14 0c0 5 4 5 4 9z M10 21h4"/></svg>Hints'],
    ['.bTab[data-bpane="marking"]', '', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3 M8 3h8v4H8z M8 14l3 3 5-6"/></svg>Marking'],
    ['.bTab[data-bpane="chat"]', '', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 18V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H9l-5 3z M8 9h8 M8 13h5"/></svg>Ask'],
    ['.bTab[data-bpane="live"]', '', '<svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 10v4 M7.5 6v12 M12 3v18 M16.5 8v8 M21 10v4"/></svg>Live']
  ];
  for (const [selector, name, icon] of controls) {
    const button = document.querySelector(selector);
    if (!button) continue;
    button.innerHTML = icon;
    if (name) button.setAttribute('aria-label', name);
    if (button.dataset.bpane) button.setAttribute('aria-pressed', String(button.classList.contains('on')));
  }
  const card = $('signedOutCard');
  // Keep the network recovery instructions if a required library was blocked.
  if (card.querySelector('#signInBtn2')) {
    card.querySelector('h2').remove();
    card.querySelector('.sub').remove();
    card.querySelector('.rowBtns').insertAdjacentHTML('beforebegin', `<h2>What would you like<br>to work on?</h2>
          <p class="sub" style="margin-top:8px">
            Write on your PDF, ask <span class="aiName">Chung GPT</span> for a hint or talk through a question
            in Live. Check answers as you go or mark the whole booklet when you’re ready.
            Your mistake book keeps the questions you want to practise again.
          </p>`);
  }
  $('pane-marking').insertAdjacentHTML('afterbegin', `<section class="cmPanel" aria-labelledby="cmTitle">
                <label for="cmToggle">
                  <span id="cmTitle">Mark as I go</span>
                  <input type="checkbox" id="cmToggle" role="switch" aria-describedby="cmHelp" autocomplete="off">
                </label>
                <p id="cmHelp">Check my answers when I move to the next page. Feedback stays on this booklet while it’s open. Use Mark my work to save a report.</p>
                <p id="cmStatus" role="status" hidden></p>
                <button class="btn btnSm" id="cmReview" type="button" hidden></button>
              </section>`);
  const pane = $('pane-live');
  pane.querySelector('.liveCard').remove();
  $('liveTranscript').remove();
  pane.insertAdjacentHTML('afterbegin', `<section class="liveCard" aria-labelledby="liveTitle">
                <div class="liveStage">
                  <div class="liveMeta"><span id="liveHelpLevel"></span><span id="liveClock"></span></div>
                  <div class="liveVisual">
                    <svg class="liveWaves" viewBox="0 0 340 132" preserveAspectRatio="none" aria-hidden="true">
                      <path d="M-6 67C54 21 82 121 149 61S246 23 278 57S324 91 346 64"/>
                      <path d="M-6 62C57 96 74 4 143 56S242 113 272 75S319 36 346 59"/>
                      <path d="M-6 66C52 34 98 126 142 59S236 28 277 68S327 88 346 63"/>
                      <path d="M-6 65C46 92 105 19 152 65S230 109 282 65S332 51 346 66"/>
                    </svg>
                    <div class="liveOrb" id="liveOrb" data-state="logo" aria-hidden="true"><span class="orbShadow"></span><span class="orbBody"><span class="orbGlass"></span><canvas class="orbStage" id="liveOrbStage"></canvas><span class="orbGloss"></span><span class="orbCap">Thinking</span></span></div>
                  </div>
                  <h3 id="liveTitle">Talk it through</h3>
                  <p id="liveStatus" role="status" aria-live="polite">Ready when you are.</p>
                  <div id="liveInputMeter" aria-hidden="true" hidden>
                    Mic level <span><i id="liveInputFill"></i></span>
                  </div>
                  <p id="livePreparation" hidden></p>
                  <div class="liveControls">
                    <button class="btn btnPrimary" id="liveStartBtn" aria-describedby="livePrivacy"><svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6a3 3 0 1 1 6 0v6a3 3 0 0 1-6 0z M5 10v2a7 7 0 0 0 14 0v-2 M12 19v3"/></svg>Start live tutoring</button>
                    <button class="btn" id="liveMuteBtn" aria-pressed="false" hidden>Mute microphone</button>
                    <button class="btn" id="liveEndBtn" hidden>End session</button>
                    <button class="btn" id="livePlaybackBtn" hidden>Enable sound</button>
                    <button class="btn" id="liveTextBtn" hidden>End Live and type in Ask</button>
                  </div>
                </div>
                <p id="livePrivacy"><svg class="studyIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 10h12q1 0 1 1v8q0 2-2 2H7q-2 0-2-2v-8q0-1 1-1z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3"/></svg><span>Starting shares microphone audio with OpenAI and this page with the teaching AI. End the session or leave the page to stop audio.</span></p>
                <div class="liveOptions">
                  <button class="btn" id="liveSubsBtn" aria-pressed="true">Subtitles: on</button>
                  <button class="btn" id="liveQuizBtn" aria-pressed="true">Keyword quizzes: on</button>
                </div>
              </section>
              <section class="liveLog" aria-labelledby="liveLogTitle">
                <h4 id="liveLogTitle">Conversation</h4>
                <div id="liveTranscript" aria-label="Live conversation transcript" tabindex="0"></div>
              </section>`);
  bindLiveControls();
  return true;
}

// Move the existing buttons, including their access checks and listeners.
// The install button must stay visible to the PWA kit's layout check.
function studyHeaderTools(mode) {
  if (typeof headerFitStop === 'function') headerFitStop();
  const header = document.querySelector('#app > header');
  const compact = matchMedia('(max-width: 1199px)');
  const phone = matchMedia('(max-width: 720px)');
  const menu = document.createElement('details');
  menu.className = 'studyTools';
  menu.innerHTML = '<summary class="btn" aria-label="More" title="More"><span>More</span>' +
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor">' +
    '<circle cx="4" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="20" cy="12" r="2"/></svg></summary><div></div>';
  const label = menu.querySelector('summary');
  const list = menu.querySelector('div');
  if (mode === 'owner') {
    const badge = document.createElement('small');
    badge.textContent = 'Private preview';
    list.append(badge);
  }
  const slots = ['adventureNav','consultLogBtn','peopleBtn','notesBtn','engineBtn','signOutBtn']
    .map(id => {
      const button = document.getElementById(id);
      const slot = document.createComment(id);
      button.before(slot);
      return { button, slot };
    });
  function layout() {
    menu.open = false;
    for (const { button, slot } of slots) {
      if (compact.matches && (button.id !== 'signOutBtn' || phone.matches)) list.append(button);
      else slot.after(button);
    }
    if (compact.matches) header.querySelector('#appsMenu').after(menu);
    else menu.remove();
  }
  function outside(event) {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  }
  document.addEventListener('click', outside, true);
  document.addEventListener('focusin', outside);
  menu.addEventListener('keydown', event => {
    if (menu.open && event.key === 'Escape') {
      event.preventDefault();
      menu.open = false;
      label.focus();
    }
  });
  list.addEventListener('click', event => {
    if (event.target.closest('button')) menu.open = false;
  });
  compact.addEventListener('change', layout);
  phone.addEventListener('change', layout);
  layout();
}
