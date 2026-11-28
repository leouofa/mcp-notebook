import * as d3 from "https://esm.sh/d3@7";

export default {
  render({ model, el }) {
    el.innerHTML = "";

    const container = document.createElement("div");
    container.className = "freezeout-widget-container";
    el.appendChild(container);

    let logSigmav = model.get("log_stickiness") ?? -25.7;
    let massGev = model.get("mass_gev") ?? 100.0;

    const xGrid = [];
    for (let x = 2.0; x <= 50.0; x += 0.5) xGrid.push(x);

    function calcFreezeout(logSig, mass) {
      const sigmav = Math.pow(10, logSig);
      let xFreeze = 22.0 + Math.log(Math.max(0.1, (mass / 100.0) * Math.sqrt(sigmav / 2.0e-26)));
      xFreeze = Math.max(12.0, Math.min(38.0, xFreeze));

      // Equilibrium yield Y_eq(x) = 0.0023 * x^1.5 * e^(-x)
      const yEq = xGrid.map(x => 0.0023 * Math.pow(x, 1.5) * Math.exp(-x));
      const freezeIdx = d3.bisector(d => d).left(xGrid, xFreeze);
      const yFreezeVal = yEq[Math.min(yEq.length - 1, freezeIdx)];

      // Actual frozen-out yield Y(x)
      const yActual = xGrid.map((x, i) => {
        if (x <= xFreeze) {
          return yEq[i];
        } else {
          // Smooth asymptotic transition to plateau
          const factor = Math.exp(-(x - xFreeze) / 3.0);
          return yFreezeVal * (1.0 - factor) + yEq[i] * factor;
        }
      });

      // Relic abundance Omega h^2
      const omegaH2 = (3.0e-27 / sigmav) * (mass / 100.0)**0.1;

      return { xFreeze, yFreezeVal, yEq, yActual, omegaH2 };
    }

    // Top Controls
    const controls = document.createElement("div");
    controls.className = "freezeout-controls";
    controls.innerHTML = `
      <div class="freezeout-slider-group">
        <label for="log-sigmav-slider">Annihilation ⟨σv⟩ (log₁₀): <strong id="lbl-sigmav">${logSigmav.toFixed(1)}</strong></label>
        <input type="range" class="freezeout-slider" id="log-sigmav-slider" min="-27.0" max="-24.0" step="0.1" value="${logSigmav}">
      </div>
      <div class="freezeout-slider-group">
        <label for="mass-gev-slider">DM Mass m_χ (GeV): <strong id="lbl-mass">${massGev.toFixed(0)}</strong></label>
        <input type="range" class="freezeout-slider" id="mass-gev-slider" min="10" max="500" step="10" value="${massGev}">
      </div>
      <div class="freezeout-stats-card">
        <div class="freezeout-stat-badge">Freeze-out x_f = m/T: <strong id="val-xf">—</strong></div>
        <div class="freezeout-stat-badge">Computed Ω_χ h²: <strong id="val-omega">—</strong></div>
        <div class="freezeout-stat-badge">Target Planck: <strong>0.120</strong></div>
        <div id="badge-freezeout-status" class="freezeout-status-badge"></div>
      </div>
    `;
    container.appendChild(controls);

    const sliderSig = controls.querySelector("#log-sigmav-slider");
    const sliderMass = controls.querySelector("#mass-gev-slider");
    const lblSig = controls.querySelector("#lbl-sigmav");
    const lblMass = controls.querySelector("#lbl-mass");
    const valXf = controls.querySelector("#val-xf");
    const valOmega = controls.querySelector("#val-omega");
    const badgeStatus = controls.querySelector("#badge-freezeout-status");

    // D3 Setup
    const margin = { top: 25, right: 30, bottom: 40, left: 65 };
    const width = 680 - margin.left - margin.right;
    const height = 300 - margin.top - margin.bottom;

    const svg = d3.select(container)
      .append("svg")
      .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
      .attr("class", "freezeout-svg")
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const xScale = d3.scaleLinear().domain([2, 50]).range([0, width]);
    const yScale = d3.scaleLog().domain([1e-18, 1e-2]).range([height, 0]);

    // Gridlines & Axes
    svg.append("g").attr("class", "grid")
      .call(d3.axisLeft(yScale).tickSize(-width).ticks(8).tickFormat(""));
    svg.append("g").attr("class", "grid")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickSize(-height).tickFormat(""));

    svg.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).ticks(8));
    svg.append("g")
      .call(d3.axisLeft(yScale).ticks(8, "~e"));

    // Axis Labels
    svg.append("text")
      .attr("x", width / 2).attr("y", height + 34)
      .attr("text-anchor", "middle")
      .attr("font-size", "11px").attr("font-weight", "600").attr("fill", "#4b5563")
      .text("Time Parameter x = m/T (Universe Cooling →)");

    svg.append("text")
      .attr("transform", "rotate(-90)")
      .attr("x", -height / 2).attr("y", -50)
      .attr("text-anchor", "middle")
      .attr("font-size", "11px").attr("font-weight", "600").attr("fill", "#4b5563")
      .text("Comoving Dark Matter Yield Y(x)");

    // Equilibrium Curve (dotted gray)
    const pathEq = svg.append("path").attr("fill", "none").attr("stroke", "#9ca3af").attr("stroke-width", 1.8).attr("stroke-dasharray", "3,3");

    // Frozen-out Actual Curve (orange/amber)
    const pathActual = svg.append("path").attr("fill", "none").attr("stroke", "#d97706").attr("stroke-width", 2.8);

    // Freeze-out Bifurcation Point Marker
    const markerFreeze = svg.append("circle").attr("r", 6).attr("fill", "#dc2626").attr("stroke", "#ffffff").attr("stroke-width", 2);

    // Freeze-out vertical guide
    const lineXf = svg.append("line").attr("stroke", "#ef4444").attr("stroke-width", 1.2).attr("stroke-dasharray", "2,2");

    // Legend
    const legend = svg.append("g").attr("transform", `translate(${width - 240}, 10)`);
    const legItems = [
      { label: "Equilibrium Thermal Track Y_eq", color: "#9ca3af", dash: "3,3" },
      { label: "Frozen Relic Abundance Y(x)", color: "#d97706", dash: "none" }
    ];
    legItems.forEach((it, idx) => {
      const g = legend.append("g").attr("transform", `translate(0, ${idx * 16})`);
      g.append("line").attr("x1", 0).attr("x2", 20).attr("y1", 0).attr("y2", 0)
        .attr("stroke", it.color).attr("stroke-width", 2).attr("stroke-dasharray", it.dash);
      g.append("text").attr("x", 26).attr("y", 3.5).attr("font-size", "9.5px").attr("fill", "#374151")
        .text(it.label);
    });

    const lineGen = (data) => d3.line()
      .x((d, i) => xScale(xGrid[i]))
      .y(d => yScale(Math.max(1e-18, d)))
      .curve(d3.curveMonotoneX)(data);

    function updateVisuals(logSig, mass) {
      const { xFreeze, yFreezeVal, yEq, yActual, omegaH2 } = calcFreezeout(logSig, mass);

      pathEq.attr("d", lineGen(yEq));
      pathActual.attr("d", lineGen(yActual));

      markerFreeze
        .attr("cx", xScale(xFreeze))
        .attr("cy", yScale(Math.max(1e-18, yFreezeVal)));

      lineXf
        .attr("x1", xScale(xFreeze)).attr("x2", xScale(xFreeze))
        .attr("y1", 0).attr("y2", height);

      valXf.textContent = xFreeze.toFixed(1);
      valOmega.textContent = omegaH2.toFixed(3);

      if (Math.abs(omegaH2 - 0.120) <= 0.025) {
        badgeStatus.className = "freezeout-status-badge miracle";
        badgeStatus.textContent = "✓ WIMP Miracle Achieved! (Matches Planck Benchmark)";
      } else if (omegaH2 > 0.145) {
        badgeStatus.className = "freezeout-status-badge overclose";
        badgeStatus.textContent = "⚠ Overclosing Universe: Too Abundant (Weak Annihilation)";
      } else {
        badgeStatus.className = "freezeout-status-badge underpopulated";
        badgeStatus.textContent = "⚠ Underpopulated: Particles Burnt Up (Too Sticky)";
      }
    }

    updateVisuals(logSigmav, massGev);

    sliderSig.addEventListener("input", (e) => {
      logSigmav = parseFloat(e.target.value);
      lblSig.textContent = logSigmav.toFixed(1);
      updateVisuals(logSigmav, massGev);
      model.set("log_stickiness", logSigmav);
      model.save_changes();
    });

    sliderMass.addEventListener("input", (e) => {
      massGev = parseFloat(e.target.value);
      lblMass.textContent = massGev.toFixed(0);
      updateVisuals(logSigmav, massGev);
      model.set("mass_gev", massGev);
      model.save_changes();
    });
  }
};
