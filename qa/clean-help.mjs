// The clean-up's stand-ins. Not a scenario file.
const beaker = (a, b) => `<svg width="420" height="250" style="position:absolute;left:190px;top:300px" viewBox="0 0 420 250" fill="none" stroke="#444" stroke-width="3"><path d="M40 20V220H240V20M40 110H240M240 60H310M210 160H310"/><g stroke="none" fill="#333" font-size="22" font-family="Arial"><text x="316" y="67">${a}</text><text x="316" y="167">${b}</text></g></svg>`;
// A page with question n, its figure at a known place, and its neighbours.
export const sheet = n => `<div style="position:relative;height:1000px"><p><b>${n - 1})</b> Name two materials that let light pass through them. <span style="float:right">(2)</span></p>
  <p style="position:absolute;top:200px;left:0"><b>${n})</b> The set-up below was left in the sun for two hours.</p>${beaker('beaker', 'water ' + n)}
  <p style="position:absolute;top:600px;left:0">What happens to the water level? Explain your answer. <span>[2]</span></p>
  <p style="position:absolute;top:800px;left:0"><b>${n + 1})</b> Name two stages in the life cycle of a frog.</p></div>`;
export const FIG = [298, 280, 535, 805];      // the figure, 0-1000 of an A4 page with 40px round it
export function cleanAi(lab, over = {}) {
  const chat = lab.ai.chat; lab.did = [];
  lab.ai.chat = async (body, engine) => {
    const said = JSON.stringify(body.messages);
    const step = /reproducing ONE question from the attached page/.test(said) && /Reproduce question/.test(said) ? 'read' : /auto-cropped figure/.test(said) ? 'refine' : /proposed clean black-and-white redraw/.test(said) ? 'compare' : '';
    if (!step) return chat(body, engine);
    lab.did.push([step, engine, body.model]);
    const own = over[step] && await over[step](engine, body); if (own !== undefined && own) return JSON.stringify(own);
    const n = (/Reproduce question \\*"(\d+)/.exec(said) || [])[1];
    return JSON.stringify(step === 'read' ? { blocks: [{ type: 'text', text: 'The set-up below was left in the sun for two hours.' }, { type: 'image', page: 1, box_2d: FIG }, { type: 'text', text: 'What happens to the water level? Explain your answer.  [2]' }], questionPage: 1 } : step === 'refine' ? { clean: true } : { faithful: true, differences: [] });
  };
  // ChatGPT Images, through polymathlc/math's callable: hands the drawing back, thinner lines and all
  lab.fn.openAiImage = async data => { lab.did.push(['draw', 'openai', data.model]); if (over.draw) { const r = await over.draw(data); if (r) return r; } return { status: 200, json: { result: { b64: data.images[0].data, mimeType: data.images[0].mimeType, model: data.model } } }; };
}
export const settled = (lab, page, n, ms = 60000) => lab.until(page, k => mistakes.filter(m => m.clean && m.clean.state === 'done').length >= k, n, ms);
