import * as d3 from "https://esm.sh/d3@7";

export default {
  render({ model, el }) {
    el.innerHTML = "";

    const container = document.createElement("div");
    container.className = "galaxy-widget-container";
    el.appendChild(container);

    let mStars = model.get("m_stars") ?? 50.0;
    let mDm = model.get("m_dm") ?? 300.0;

    const rKpc = [];
    for (let r = 0.5; r <= 35.0; r += 0.25) rKpc.push(r);
    const G = 4.30e-6; // (km/s)^2 * kpc / M_sun

    function calcSpeeds(ms, md) {
      const rDisk = 4.0;
      const rCore = 8.0;
      const vStars = [];
      const vHalo = [];
      const vTotal = [];
      const vKep = [];

      let peakStars = 0;
      let peakR = 4.0;

      for (let i = 0; i < rKpc.length; i++) {
        const r = rKpc[i];
        // Visible disk
        const mDiskEnc = (ms * 1e9) * (1.0 - (1.0 + r / rDisk) * Math.exp(-r / rDisk));
        const vs = Math.sqrt(Math.max(0, G * mDiskEnc / r));
        vStars.push(vs);
        if (vs > peakStars) {
          peakStars = vs;
          peakR = r;
        }

        // Dark matter halo
        const mDmEnc = (md * 1e9) * (1.0 - (rCore / r) * Math.atan(r / rCore));
        const vh = Math.sqrt(Math.max(0, G * mDmEnc / r));
        vHalo.push(vh);

        // Total
        vTotal.push(Math.sqrt(vs * vs + vh * vh));
      }

      for (let i = 0; i < rKpc.length; i++) {
        const r = rKpc[i];
        if (r <= peakR) {
          vKep.push(vStars[i]);
        } else {
          vKep.push(peakStars * Math.sqrt(peakR / r));
        }
      }

      return { vStars, vHalo, vTotal, vKep };
    }

    // Top Controls
    const controls = document.createElement("div");
    controls.className = "galaxy-controls";
    controls.innerHTML = `
      <div class="galaxy-slider-group">
        <label for="m-stars-slider">Visible Stars (10⁹ M☉): <strong id="lbl-stars">${mStars.toFixed(0)}</strong></label>
        <input type="range" class="galaxy-slider" id="m-stars-slider" min="10" max="100" step="5" value="${mStars}">
      </div>
      <div class="galaxy-slider-group">
        <label for="m-dm-slider">Dark Matter Halo (10⁹ M☉): <strong id="lbl-dm">${mDm.toFixed(0)}</strong></label>
        <input type="range" class="galaxy-slider" id="m-dm-slider" min="0" max="600" step="20" value="${mDm}">
      </div>
      <div class="galaxy-stats-card">
        <div class="galaxy-stat-badge">v_outer (35 kpc): <strong id="val-vouter">—</strong> km/s</div>
        <div class="galaxy-stat-badge">Keplerian Falloff: <strong id="val-vkep">—</strong> km/s</div>
        <div id="badge-discrepancy" class="galaxy-discrepancy-badge"></div>
      </div>
    `;
    container.appendChild(controls);

    const sliderStars = controls.querySelector("#m-stars-slider");
    const sliderDm = controls.querySelector("#m-dm-slider");
    const lblStars = controls.querySelector("#lbl-stars");
    const lblDm = controls.querySelector("#lbl-dm");
    const valVouter = controls.querySelector("#val-vouter");
    const valVkep = controls.querySelector("#val-vkep");
    const badgeDisc = controls.querySelector("#badge-discrepancy");

    // D3 Chart Setup
    const margin = { top: 25, right: 30, bottom: 40, left: 55 };
    const width = 680 - margin.left - margin.right;
    const height = 300 - margin.top - margin.bottom;

    const svg = d3.select(container)
      .append("svg")
      .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
      .attr("class", "galaxy-svg")
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const xScale = d3.scaleLinear().domain([0, 35]).range([0, width]);
    const yScale = d3.scaleLinear().domain([0, 320]).range([height, 0]);

    // Gridlines & Axes
    svg.append("g").attr("class", "grid")
      .call(d3.axisLeft(yScale).tickSize(-width).tickFormat(""));
    svg.append("g").attr("class", "grid")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickSize(-height).tickFormat(""));

    svg.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).ticks(8));
    svg.append("g")
      .call(d3.axisLeft(yScale).ticks(6));

    // Axis Labels
    svg.append("text")
      .attr("x", width / 2).attr("y", height + 34)
      .attr("text-anchor", "middle")
      .attr("font-size", "11px").attr("font-weight", "600").attr("fill", "#4b5563")
      .text("Distance from Galaxy Center r [kpc]");

    svg.append("text")
      .attr("transform", "rotate(-90)")
      .attr("x", -height / 2).attr("y", -40)
      .attr("text-anchor", "middle")
      .attr("font-size", "11px").attr("font-weight", "600").attr("fill", "#4b5563")
      .text("Orbital Speed v(r) [km/s]");

    // Legend
    const legend = svg.append("g").attr("transform", `translate(${width - 200}, 10)`);
    const legItems = [
      { label: "Total Observed v_total", color: "#6d28d9", dash: "none", width: 3 },
      { label: "Dark Matter Halo v_halo", color: "#06b6d4", dash: "4,3", width: 2 },
      { label: "Visible Stars v_stars", color: "#ea580c", dash: "4,3", width: 2 },
      { label: "Keplerian Expected v_kep", color: "#9ca3af", dash: "2,2", width: 1.5 }
    ];
    legItems.forEach((it, idx) => {
      const g = legend.append("g").attr("transform", `translate(0, ${idx * 16})`);
      g.append("line").attr("x1", 0).attr("x2", 22).attr("y1", 0).attr("y2", 0)
        .attr("stroke", it.color).attr("stroke-width", it.width).attr("stroke-dasharray", it.dash);
      g.append("text").attr("x", 28).attr("y", 3.5).attr("font-size", "9.5px").attr("fill", "#374151")
        .text(it.label);
    });

    // Paths
    const pathTotal = svg.append("path").attr("fill", "none").attr("stroke", "#6d28d9").attr("stroke-width", 3);
    const pathHalo = svg.append("path").attr("fill", "none").attr("stroke", "#06b6d4").attr("stroke-width", 2).attr("stroke-dasharray", "4,3");
    const pathStars = svg.append("path").attr("fill", "none").attr("stroke", "#ea580c").attr("stroke-width", 2).attr("stroke-dasharray", "4,3");
    const pathKep = svg.append("path").attr("fill", "none").attr("stroke", "#9ca3af").attr("stroke-width", 1.5).attr("stroke-dasharray", "2,2");

    const lineGen = (data) => d3.line()
      .x((d, i) => xScale(rKpc[i]))
      .y(d => yScale(d))
      .curve(d3.curveMonotoneX)(data);

    function updateVisuals(ms, md) {
      const { vStars, vHalo, vTotal, vKep } = calcSpeeds(ms, md);

      pathTotal.attr("d", lineGen(vTotal));
      pathHalo.attr("d", lineGen(vHalo));
      pathStars.attr("d", lineGen(vStars));
      pathKep.attr("d", lineGen(vKep));

      const vOut = vTotal[vTotal.length - 1];
      const vK = vKep[vKep.length - 1];
      valVouter.textContent = vOut.toFixed(1);
      valVkep.textContent = vK.toFixed(1);

      const ratio = vOut / Math.max(1, vK);
      if (md === 0) {
        badgeDisc.style.background = "#fee2e2";
        badgeDisc.style.color = "#b91c1c";
        badgeDisc.textContent = "No Dark Matter: Follows Keplerian Falloff (Keplerian Discrepancy = 0)";
      } else {
        badgeDisc.style.background = "#ede9fe";
        badgeDisc.style.color = "#5b21b6";
        badgeDisc.textContent = `Dark Matter Dominated: Flat Plateau (${((ratio - 1) * 100).toFixed(0)}% Speed Boost over Kepler)`;
      }
    }

    updateVisuals(mStars, mDm);

    sliderStars.addEventListener("input", (e) => {
      mStars = parseFloat(e.target.value);
      lblStars.textContent = mStars.toFixed(0);
      updateVisuals(mStars, mDm);
      model.set("m_stars", mStars);
      model.save_changes();
    });

    sliderDm.addEventListener("input", (e) => {
      mDm = parseFloat(e.target.value);
      lblDm.textContent = mDm.toFixed(0);
      updateVisuals(mStars, mDm);
      model.set("m_dm", mDm);
      model.save_changes();
    });
  }
};
