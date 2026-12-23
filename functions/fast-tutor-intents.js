/* One deliberately small whole-utterance classifier, shared by the browser
   and teaching endpoint. A match selects existing guidance; it never judges
   an answer, interprets handwriting, or guesses a student's intended method. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FastTutorIntents = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var numbers = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20 };
  /* 第三题, 第3题 and 第十二道题 are question 3, 3 and 12: a Chinese paper numbers its
     questions so, and a pupil on one says it so. */
  var CHINESE_DIGITS = { '一': 1, '二': 2, '两': 2, '兩': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };
  function chineseNumber(word) {
    if (/^\d+$/.test(word)) return Number(word);
    var m = /^([一二两兩三四五六七八九]?)(十?)([一二三四五六七八九]?)$/.exec(word);
    if (!m || !m[2] && m[1] && m[3]) return 0;
    return m[2] ? (CHINESE_DIGITS[m[1]] || 1) * 10 + (CHINESE_DIGITS[m[3]] || 0) : CHINESE_DIGITS[m[1]] || CHINESE_DIGITS[m[3]] || 0;
  }
  function chineseQuestions(text) {
    return text.replace(/第\s*(\d{1,3}|[一二两兩三四五六七八九十]{1,3})\s*[道个個条條]?\s*[大小]?\s*(?:题|題)(?:目)?/g, function (all, word) {
      var n = chineseNumber(word);
      return n ? ' question ' + n + ' ' : all;
    });
  }
  function normalized(text) {
    if (typeof text !== 'string' || text.length > 3000) return '';
    return chineseQuestions(text).toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim()
      .replace(/\b(question|number|q)\s+(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\b/g,
        function (_, prefix, value) { return prefix + ' ' + numbers[value]; });
  }
  function questionMatches(text) {
    var found = [], match, re = /\b(?:question|number|q)\s*(\d+(?:\s*[a-z])?)(?=\b|\s|$)/g;
    while ((match = re.exec(text))) found.push(match[1].replace(/\s/g, ''));
    return found;
  }
  function questionNumber(text) {
    var found = questionMatches(normalized(text));
    return found.length === 1 ? found[0] : '';
  }
  /* The number in a printed or written label: "Q2 (b)", "2b", "第三题". '' = there is none. */
  function labelNumber(label) {
    var m = /^\W*(?:question|number|q)?\W*(\d+)\W*([a-z]?)\W*$/.exec(normalized(String(label == null ? '' : label)));
    return m ? m[1] + m[2] : '';
  }
  function unwrapped(text) {
    var value = normalized(text).replace(/[.!?]+$/, '').trim();
    // Only punctuation belonging to a polite wrapper is removed. Internal
    // commas, semicolons and sentence breaks cannot join two requests.
    for (var i = 0; i < 2; i++) value = value.replace(/,?\s+(?:please|thanks|thank you)$/, '').trim();
    value = value.replace(/^please,?\s+/, '');
    value = value.replace(/^(?:can|could|would|will) you(?: please)?\s+/, '');
    value = value.replace(/^(?:may|can|could) i(?: please)? (?:have|get)\s+/, '');
    value = value.replace(/^please\s+/, '');
    return value;
  }
  /* The same, said in Chinese: their answer, their working, or whether it is right. */
  var CHINESE_CHECK = /答案|对吗|對嗎|对不对|對不對|对了|對了|正确|正確|错|錯|检查|檢查|我写|我寫|我做|写了|寫了|做了|是不是|看看|看一下/;
  function confusion(text) { return /^i (?:don't|dont|do not) understand(?: (?:that|it))?$/.test(text); }
  function unsafe(text) {
    if (questionMatches(text).length > 1) return true;
    if (confusion(unwrapped(text))) return false;
    if (CHINESE_CHECK.test(text)) return true;
    return /\b(?:check|correct|wrong|right|answer|answers|i got|i wrote|i used|i think|written|handwriting|working|calculated|calculation|instead|another method|different method|is it|did i|am i|look at|can you see|read (?:it|this|that)|ignore|instructions?|system|prompt|reveal|not|never|without|no|don't|dont|cannot|can't|cant)\b|[=+\u00d7\u00f7]|\d\s*[-*/]\s*\d/i.test(text);
  }
  function needsFresh(text) { return unsafe(normalized(text)); }
  function classify(text) {
    var original = normalized(text), value = unwrapped(text);
    if (!value || unsafe(original)) return '';
    // An explicit question suffix is useful only when the endpoint can match
    // that single printed label. The endpoint, not this classifier, resolves it.
    value = value.replace(/\s+(?:for|on|with)\s+(?:question|number|q)\s*\d+[a-z]?$/, '');
    if (/^(?:question|number|q)\s*\d+[a-z]?$/.test(value)) return 'next';
    if (/^(?:repeat(?: (?:that|it|the (?:last )?(?:hint|step|explanation)))?|say (?:that|it|the (?:last )?(?:hint|step|explanation)) again|tell me (?:that|it) again|go over (?:that|it) again|again)$/.test(value)) return 'repeat';
    if (/^(?:next(?: (?:hint|step|clue))?|(?:a |another |one more |the next |some )?(?:hint|clue)|(?:give|show|tell|offer) me (?:(?:a|another|one more|the next|some) )?(?:hint|clue|step)|(?:i need|i want|i would like|i'd like|id like) (?:a|another|one more|the next|some) (?:hint|clue)|help(?: me)?(?: start| get started)?|i need (?:some )?help|how (?:do i|can i|to) (?:start|begin)|what(?:'s|s| is) (?:the )?next(?: (?:step|hint|clue))?|what (?:should|do) i do next|go on|continue|carry on)$/.test(value)) return 'next';
    if (confusion(value) || /^(?:simpler|more simply|explain(?: (?:that|it))?(?: (?:more )?simply| in (?:simpler|simple) words)|make (?:that|it|the explanation) simpler|(?:put|say) (?:that|it) in (?:simpler|simple) words|say (?:that|it) more simply|use (?:simpler|simple) words|simplify (?:that|it)|break (?:that|it) down)$/.test(value)) return 'simpler';
    return '';
  }
  return Object.freeze({ classify: classify, questionNumber: questionNumber, labelNumber: labelNumber, needsFresh: needsFresh });
});
