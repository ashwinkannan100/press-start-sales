"use strict";

const regions = {
  Global: "Worldwide", NA: "North America", EU: "Europe", JP: "Japan", Other: "Other markets"
};
const geographic = Object.keys(regions).slice(1);
const colors = { mint: "#78f2cb", violet: "#b6a0ff", gold: "#ffcb81", soft: "#bdbbd6" };
const $ = id => document.getElementById(id);
const percent = d3.format(".1%");
const units = d3.format(",.2~f");
const steps = [...document.querySelectorAll("[data-step]")];
const tabs = [...document.querySelectorAll("[data-scene]")];
const tooltip = $("tooltip");
const videoUrl = ""; // Add the team's YouTube URL here when it is available.
let rows, annual, ranked, prefix, total, genres;
let scene = 0;
let region = "Global";
let cutoff = 1;
let scrollTarget = null;
let scrollTimer;
let frame;

if (videoUrl) {
  const link = document.createElement("a");
  link.href = videoUrl;
  link.textContent = "Watch the project demo";
  $("video-link").append(link);
  $("video-link").hidden = false;
}

function positionTip(x, y) {
  tooltip.style.left = Math.max(8, Math.min(x + 12, innerWidth - tooltip.offsetWidth - 8)) + "px";
  tooltip.style.top = Math.max(8, Math.min(y + 12, innerHeight - tooltip.offsetHeight - 8)) + "px";
}

function hideTip() {
  tooltip.hidden = true;
}

function inspect(selection, describe) {
  function show(event, datum) {
    tooltip.textContent = describe(datum);
    tooltip.hidden = false;
    const box = this.getBoundingClientRect();
    if (event.type === "focus") positionTip(box.left + box.width / 2, box.top);
    else positionTip(event.clientX, event.clientY);
  }

  selection.attr("tabindex", 0).attr("role", "img").attr("aria-label", describe)
    .on("pointerenter pointermove focus", show)
    .on("pointerleave blur", hideTip)
    .on("keydown", event => { if (event.key === "Escape") hideTip(); });
}

function plot(id, height, description) {
  const host = $(id);
  const width = Math.max(240, host.clientWidth);
  let svg = d3.select(host).select("svg");
  if (svg.empty()) svg = d3.select(host).append("svg");
  svg.attr("viewBox", [0, 0, width, height]).attr("aria-label", description);
  svg.selectAll("*").remove();
  return { svg, width, height };
}

function horizontalGrid(svg, x, y, x0, x1, formatter) {
  svg.append("g").attr("transform", `translate(${x},0)`)
    .call(d3.axisLeft(y).ticks(4).tickSize(x0 - x1).tickFormat(formatter))
    .call(g => g.select(".domain").remove());
}

function timeline(id, hero = false) {
  const mobile = innerWidth <= 760;
  const { svg, width, height } = plot(id, hero ? 315 : mobile ? 200 : 305, "Recorded global sales by the release year of each game");
  const left = 40, right = width - 12, top = 38, bottom = height - 32;
  const x = d3.scaleLinear([1980, 2016], [left, right]);
  const y = d3.scaleLinear([0, 750], [bottom, top]);
  const peak = d3.greatest(annual, d => d.sales);
  const gradient = svg.append("defs").append("linearGradient").attr("id", id + "-gradient")
    .attr("x2", "0%").attr("y2", "100%");
  gradient.append("stop").attr("offset", "0%").attr("stop-color", colors.mint).attr("stop-opacity", .45);
  gradient.append("stop").attr("offset", "100%").attr("stop-color", colors.mint).attr("stop-opacity", .015);
  horizontalGrid(svg, left, y, left, right, d => d + "M");
  svg.append("g").attr("transform", `translate(0,${bottom})`)
    .call(d3.axisBottom(x).tickValues(width < 400 ? [1980, 1990, 2000, 2010, 2016] : [1980, 1985, 1990, 1995, 2000, 2005, 2010, 2016]).tickFormat(d3.format("d")));
  svg.append("path").datum(annual).attr("fill", `url(#${id}-gradient)`)
    .attr("d", d3.area().x(d => x(d.year)).y0(bottom).y1(d => y(d.sales)).curve(d3.curveMonotoneX));
  svg.append("path").datum(annual).attr("fill", "none").attr("stroke", colors.mint).attr("stroke-width", 2.5)
    .attr("d", d3.line().x(d => x(d.year)).y(d => y(d.sales)).curve(d3.curveMonotoneX));
  svg.append("line").attr("x1", x(peak.year)).attr("x2", x(peak.year)).attr("y1", y(peak.sales)).attr("y2", bottom)
    .attr("stroke", colors.mint).attr("stroke-dasharray", "4 5").attr("opacity", .65);
  svg.append("circle").attr("cx", x(peak.year)).attr("cy", y(peak.sales)).attr("r", 4).attr("fill", colors.mint);
  svg.append("text").attr("class", "annotation").attr("x", x(peak.year) - 8).attr("y", y(peak.sales) - 11)
    .attr("text-anchor", "end").text(`${peak.year} · ${units(peak.sales)}M`);
  const bins = svg.append("g").selectAll("g").data(annual).join("g");
  bins.append("rect").attr("class", "row-fill").attr("x", d => Math.max(left, x(d.year - .5)))
    .attr("y", top).attr("width", d => Math.min(right, x(d.year + .5)) - Math.max(left, x(d.year - .5))).attr("height", bottom - top);
  inspect(bins, d => `${d.year}\n${units(d.sales)}M global units · ${d3.format(",")(d.count)} records`);
}

function concentration() {
  const { svg, width, height } = plot("story-chart", innerWidth <= 760 ? 170 : 260, "Cumulative share of global game sales ranked from highest to lowest");
  const left = 40, right = width - 14, bottom = height - 30;
  const x = d3.scaleLinear([0, 1], [left, right]);
  const y = d3.scaleLinear([0, 1], [bottom, 26]);
  const series = d3.range(101).map(p => [p / 100, prefix[Math.round(p * rows.length / 100)] / total]);
  const shareAt = value => prefix[Math.round(value * rows.length / 100)] / total;
  horizontalGrid(svg, left, y, left, right, d3.format(".0%"));
  svg.append("g").attr("transform", `translate(0,${bottom})`).call(d3.axisBottom(x).ticks(5).tickFormat(d3.format(".0%")));
  svg.append("path").datum(series).attr("fill", "#78f2cb25")
    .attr("d", d3.area().x(d => x(d[0])).y0(bottom).y1(d => y(d[1])));
  svg.append("line").attr("x1", left).attr("x2", right).attr("y1", bottom).attr("y2", y(1))
    .attr("stroke", colors.soft).attr("stroke-dasharray", "4 5");
  svg.append("path").datum(series).attr("fill", "none").attr("stroke", colors.mint).attr("stroke-width", 2.5)
    .attr("d", d3.line().x(d => x(d[0])).y(d => y(d[1])));
  const rule = svg.append("line").attr("stroke", colors.gold).attr("y2", bottom);
  const marker = svg.append("circle").attr("r", 5).attr("fill", colors.gold);
  const annotation = svg.append("text").attr("class", "annotation").attr("y", 16);
  const slider = $("cutoff");
  function update() {
    const xp = x(cutoff / 100), yp = y(shareAt(cutoff));
    rule.attr("x1", xp).attr("x2", xp).attr("y1", yp);
    marker.attr("cx", xp).attr("cy", yp);
    annotation.attr("x", left).text(`Top ${cutoff}% account for ${percent(shareAt(cutoff))} of units`);
    $("cutoff-value").textContent = cutoff + "%";
    slider.setAttribute("aria-valuetext", `Top ${cutoff} percent of records, ${percent(shareAt(cutoff))} of units`);
  }
  slider.oninput = () => { cutoff = +slider.value; update(); };
  update();
}

function genreShares(records, market) {
  const sums = d3.rollup(records, group => d3.sum(group, d => d[market]), d => d.genre);
  const denominator = d3.sum(sums.values());
  return {
    denominator,
    shares: new Map(genres.map(genre => [genre, denominator ? (sums.get(genre) ?? 0) / denominator : 0]))
  };
}

function bars(id, values, options) {
  const { svg, width, height } = plot(id, options.height, options.description);
  const left = Math.min(width * .32, 126), right = width - 46, bottom = height - 26;
  const x = d3.scaleLinear([0, options.max], [left, right]);
  const y = d3.scaleBand(values.map(d => d.label), [4, bottom - 5]).padding(.25);
  svg.append("g").attr("transform", `translate(0,${bottom})`)
    .call(d3.axisBottom(x).ticks(width < 450 ? 3 : 6).tickSize(5 - bottom).tickFormat(d3.format(".0%")))
    .call(g => g.select(".domain").remove());
  const group = svg.append("g").selectAll("g").data(values).join("g").attr("transform", d => `translate(0,${y(d.label)})`);
  group.append("rect").attr("class", "row-fill").attr("width", width).attr("height", y.bandwidth());
  group.append("text").attr("x", left - 8).attr("y", y.bandwidth() / 2).attr("dominant-baseline", "central")
    .attr("text-anchor", "end").text(d => d.label);
  group.append("rect").attr("class", "focus-outline").attr("x", left).attr("width", d => x(d.value) - left)
    .attr("height", y.bandwidth()).attr("rx", 2).attr("fill", d => d.color || colors.mint);
  group.append("text").attr("class", "annotation").attr("x", d => x(options.endpoints ? Math.max(d.value, d.a, d.b) : d.value) + 8)
    .attr("y", y.bandwidth() / 2).attr("dominant-baseline", "central").text(d => percent(d.value));
  if (options.endpoints) {
    group.append("circle").attr("cx", d => x(d.a)).attr("cy", y.bandwidth() * .29).attr("r", 4)
      .attr("fill", colors.violet).attr("stroke", "#151629");
    group.append("path").attr("d", d3.symbol(d3.symbolDiamond, 40)).attr("fill", colors.gold).attr("stroke", "#151629")
      .attr("transform", d => `translate(${x(d.b)},${y.bandwidth() * .71})`);
  }
  inspect(group, options.describe);
}

function regionalChart() {
  const share = genreShares(rows, region);
  const values = Array.from(share.shares, ([label, value]) => ({
    label, value, color: label === "Role-Playing" ? colors.violet : colors.mint
  })).sort((a, b) => b.value - a.value);
  bars("story-chart", values.slice(0, 6), {
    height: innerWidth <= 760 ? 180 : 280,
    max: .32,
    description: `Six leading genres in ${regions[region]} by share of recorded sales`,
    describe: d => `${d.label} · ${regions[region]}\n${percent(d.value)} of regional units · ${units(d.value * share.denominator)}M units`
  });
}

const scenes = [
  ["The console-era crest", "Global sales by release year · millions of units", "Hover over a year or tab through the chart to inspect it."],
  ["How much did the hits sell?", "Cumulative shares · records sorted by global sales", "Horizontal axis shows the top share of records. The dashed line shows equal sales per record."],
  ["Different markets, different favorites", "Six leading genres · share of the selected market’s units", "Role-playing is highlighted in lavender when it ranks in the top six."]
];

function renderScene() {
  hideTip();
  const [title, subtitle, caption] = scenes[scene];
  $("scene-title").textContent = title;
  $("scene-sub").textContent = subtitle;
  $("scene-caption").textContent = caption;
  const controls = $("scene-controls");
  controls.replaceChildren();
  controls.className = "";
  if (scene === 0) timeline("story-chart");
  if (scene === 1) {
    controls.className = "chart-controls peak-control";
    controls.innerHTML = '<label for="cutoff">Top records</label><input type="range" id="cutoff" min="1" max="100"><output for="cutoff" id="cutoff-value"></output>';
    $("cutoff").value = cutoff;
    concentration();
  }
  if (scene === 2) {
    controls.className = "region-switch";
    Object.entries(regions).forEach(([key, name]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = name;
      button.setAttribute("aria-pressed", key === region);
      button.onclick = () => {
        region = key;
        [...controls.children].forEach(child => child.setAttribute("aria-pressed", child === button));
        $("scene-sub").textContent = `Six leading genres · share of ${regions[region]} units`;
        hideTip();
        regionalChart();
      };
      controls.append(button);
    });
    $("scene-sub").textContent = `Six leading genres · share of ${regions[region]} units`;
    regionalChart();
  }
  tabs.forEach((tab, i) => tab.setAttribute("aria-pressed", i === scene));
  steps.forEach((step, i) => step.classList.toggle("current", i === scene));
}

const cohorts = {
  early: [1980, 1994], disc: [1995, 2004], boom: [2005, 2010], late: [2011, 2016]
};

function lab() {
  hideTip();
  const era = $("era").value;
  const a = $("market-a").value, b = $("market-b").value, weight = +$("weight").value / 100;
  const context = $("lab-context");
  const cohort = era === "all" ? rows : rows.filter(d => {
    if (era === "unknown") return d.year === null;
    const [start, end] = cohorts[era];
    return d.year >= start && d.year <= end;
  });
  const marketA = genreShares(cohort, a), marketB = genreShares(cohort, b);
  $("weight-value").textContent = d3.format(".0%")(weight);
  const values = genres.map(label => {
    const first = marketA.shares.get(label), second = marketB.shares.get(label);
    return { label, a: first, b: second, value: first * (1 - weight) + second * weight };
  }).sort((first, second) => d3.descending(first.value, second.value) || d3.ascending(first.label, second.label));
  const leaders = values.filter(d => Math.abs(d.value - values[0].value) < 1e-10);
  const labels = new Intl.ListFormat("en").format(leaders.map(d => d.label));
  $("lab-result").textContent = `${labels} ${leaders.length === 1 ? "leads" : "tie for the lead"} at ${percent(leaders[0].value)}`;
  context.textContent = `${d3.format(",")(cohort.length)} records in this cohort · ${regions[a]}: ${units(marketA.denominator)}M units · ${regions[b]}: ${units(marketB.denominator)}M units`;
  bars("lab-chart", values, {
    height: 410, max: .5, endpoints: true,
    description: "Genre shares under your custom blend, with markers for each market’s individual share",
    describe: d => `${d.label}\nBlend: ${percent(d.value)}\nMarket A · ${regions[a]}: ${percent(d.a)}\nMarket B · ${regions[b]}: ${percent(d.b)}`
  });
}

function gameChart() {
  hideTip();
  const game = ranked.find(d => String(d.rank) === $("game").value);
  if (!game) {
    $("game-chart").replaceChildren();
    $("game-status").textContent = "No game titles match that search.";
    return;
  }
  const sum = d3.sum(geographic, key => game[key]);
  $("game-status").textContent = `${game.year ?? "Unknown year"} · ${game.genre} · ${units(game.Global)}M global units`;
  if (!sum) {
    $("game-chart").replaceChildren();
    $("game-status").textContent += " · No positive regional units recorded";
    return;
  }
  bars("game-chart", geographic.map(key => ({ label: regions[key], value: game[key] / sum, sales: game[key] })), {
    height: 158, max: 1,
    description: `Distribution of ${game.name} sales across four regions`,
    describe: d => `${d.label}\n${percent(d.value)} of regional units · ${units(d.sales)}M units`
  });
}

function search() {
  const needle = $("game-search").value.trim().toLowerCase();
  const matches = ranked.filter(d => d.name.toLowerCase().includes(needle)).slice(0, 50);
  const select = $("game");
  select.replaceChildren(...matches.map(d => new Option(`${d.name} · ${d.platform}`, d.rank)));
  select.disabled = matches.length === 0;
  gameChart();
}

function syncScroll() {
  frame = undefined;
  const travel = document.documentElement.scrollHeight - innerHeight;
  document.querySelector(".progress").style.transform = `scaleX(${travel > 0 ? scrollY / travel : 0})`;
  if (scrollTarget !== null) return;
  const mobile = innerWidth <= 760;
  const trigger = innerHeight * (mobile ? .85 : .55);
  let active = 0;
  steps.forEach((step, index) => { if (step.getBoundingClientRect().top <= trigger) active = index; });
  if (scene !== active) {
    scene = active;
    renderScene();
  }
}

function requestScrollSync() {
  if (frame === undefined) frame = requestAnimationFrame(syncScroll);
  if (scrollTarget !== null) {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => { scrollTarget = null; }, 170);
  }
}

async function init() {
  rows = await d3.csv("vgsales.csv", d => ({
    rank: +d.Rank, name: d.Name, platform: d.Platform, year: /^\d{4}$/.test(d.Year) ? +d.Year : null,
    genre: d.Genre, ...Object.fromEntries(Object.keys(regions).map(key => [key, +d[key + "_Sales"]]))
  }));
  ranked = [...rows].sort((a, b) => d3.descending(a.Global, b.Global) || d3.ascending(a.rank, b.rank));
  prefix = [0];
  ranked.forEach(d => prefix.push(prefix.at(-1) + d.Global));
  total = prefix.at(-1);
  genres = [...new Set(rows.map(d => d.genre))].sort();
  const byYear = d3.group(rows, d => d.year);
  annual = d3.range(1980, 2017).map(year => {
    const cohort = byYear.get(year) ?? [];
    return { year, count: cohort.length, sales: d3.sum(cohort, d => d.Global) };
  });
  $("total-rows").textContent = d3.format(",")(rows.length);
  $("total-sales").textContent = (total / 1000).toFixed(2) + "B";
  $("total-platforms").textContent = new Set(rows.map(d => d.platform)).size;
  const controls = document.createElement("div");
  controls.id = "scene-controls";
  $("story-chart").after(controls);

  tabs.forEach((tab, i) => {
    tab.onclick = () => {
      scrollTarget = i;
      scene = i;
      renderScene();
      const trigger = innerHeight * (innerWidth <= 760 ? .85 : .55);
      const step = steps[i].getBoundingClientRect();
      const destination = scrollY + step.top - Math.max(80, trigger - step.height * .25);
      window.scrollTo({ top: destination });
      requestScrollSync();
    };
  });
  ["market-a", "market-b"].forEach(id => {
    $(id).replaceChildren(...geographic.map(key => new Option(regions[key], key)));
    $(id).onchange = lab;
  });
  $("market-b").value = "JP";
  $("era").onchange = lab;
  $("weight").oninput = lab;
  $("game-search").oninput = search;
  $("game").onchange = gameChart;

  timeline("hero-chart", true);
  renderScene();
  lab();
  search();
  syncScroll();
  addEventListener("scroll", () => { hideTip(); requestScrollSync(); }, { passive: true });
  let resizeTimer;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      timeline("hero-chart", true);
      renderScene();
      lab();
      gameChart();
      syncScroll();
    }, 100);
  });
}

init().catch(error => {
  console.error(error);
  $("load-error").hidden = false;
});
