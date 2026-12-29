// The hand sort. A shopper typed a search, six products came down the belt, and the player taps them
// in the best order. Then the answers appear, together with the points of the two machines.
//
// round: which search we are at. order: the products tapped so far. orders: all finished searches.
// closed: true as soon as the parcel is closed and the answers may be shown.

// Points for each letter: an exact match is worth ten substitutes.
const GAIN = { E: 1, S: 0.1, C: 0.01, I: 0 };
const NAMES = { E: "exact", S: "substitute", C: "complement", I: "irrelevant" };
const $ = (id) => document.getElementById(id);
let round, order, orders, closed;

// Make one piece of the page. The text goes in as plain text, so a strange product name can never
// turn into program code.
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// The same score as ndcg() in src/aislerank/metrics.py.
function score(item, ids) {
  const label = Object.fromEntries(item.products.map((p) => [p.id, p.label]));
  const sum = (gains) => gains.reduce((total, gain, i) => total + gain / Math.log2(i + 2), 0);
  const gains = ids.map((id) => GAIN[label[id]]);
  return { ndcg: sum(gains) / sum([...gains].sort((a, b) => b - a)), missort: label[ids[0]] === "I" };
}

// Paint the current search. This runs again after every tap.
function draw() {
  const item = GAME[round];
  $("count").textContent = `Parcel ${round + 1} of ${GAME.length}`;
  $("query").textContent = `“${item.query}”`;
  $("belt").replaceChildren(...item.products.map((product) => {
    const place = order.indexOf(product.id);
    const button = el("button", place < 0 ? "" : "chosen");
    button.append(el("span", "place", place < 0 ? "" : place + 1), el("span", "", product.text));
    if (closed) button.append(el("span", `label ${product.label}`, NAMES[product.label]));
    button.disabled = closed || place >= 0;
    button.onclick = () => { order.push(product.id); draw(); };
    const row = el("li");
    row.append(button);
    return row;
  }));
  $("undo").disabled = closed || !order.length;
  $("next").disabled = order.length < item.products.length;
  $("next").textContent = !closed ? "Close the parcel" : round + 1 < GAME.length ? "Next parcel" : "Shift report";
  $("result").textContent = !closed ? "" : `You ${score(item, order).ndcg.toFixed(2)} · Keyword machine `
    + `${score(item, item.keyword).ndcg.toFixed(2)} · Meaning machine ${score(item, item.meaning).ndcg.toFixed(2)}`;
}

// The end of the shift: average points for everybody, best sorter on top.
function report() {
  $("round").hidden = true;
  $("report").hidden = false;
  const average = (all) => {
    const scores = GAME.map((item, i) => score(item, all[i]));
    return { ndcg: scores.reduce((t, s) => t + s.ndcg, 0) / scores.length, missorts: scores.filter((s) => s.missort).length };
  };
  const sorters = [["You", average(orders)], ["Keyword machine", average(GAME.map((g) => g.keyword))],
    ["Meaning machine", average(GAME.map((g) => g.meaning))]];
  const beaten = sorters.slice(1).filter(([, s]) => sorters[0][1].ndcg > s.ndcg).length;
  // Losing is allowed. Being boring about it is not.
  $("verdict").textContent = ["The machines win this shift. They also never need a coffee, which is hardly fair.",
    "One machine beaten, one to go.", "Both machines beaten. Please tell them gently."][beaten];
  $("rows").replaceChildren(...sorters.sort((a, b) => b[1].ndcg - a[1].ndcg).map(([name, s]) => {
    const row = el("tr");
    row.append(el("td", "", name), el("td", "", s.ndcg.toFixed(3)), el("td", "", `${s.missorts} of ${GAME.length}`));
    return row;
  }));
}

function start() {
  [round, order, orders, closed] = [0, [], [], false];
  $("round").hidden = false;
  $("report").hidden = true;
  draw();
}

$("undo").onclick = () => { order.pop(); draw(); };
$("again").onclick = start;
$("next").onclick = () => {
  // First click: close the parcel and show the answers. Second click: next search.
  if (!closed) { closed = true; orders.push(order); return draw(); }
  if (round + 1 === GAME.length) return report();
  [round, order, closed] = [round + 1, [], false];
  draw();
};
// The file is made inside the browser. Nothing is sent anywhere.
$("save").onclick = () => {
  const file = new Blob([JSON.stringify({ date: new Date().toISOString().slice(0, 10), orders }, null, 1) + "\n"]);
  const link = el("a");
  link.href = URL.createObjectURL(file);
  link.download = "my-hand-sort.json";
  link.click();
  URL.revokeObjectURL(link.href);
};
start();
