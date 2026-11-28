import * as d3 from "https://esm.sh/d3@7";

export default {
  render({ model, el }) {
    el.innerHTML = "";

    const container = document.createElement("div");
    container.className = "coann-widget-container";
    el.appendChild(container);

    let mChi = model.get("m_chi") ?? 150.0;
    let deltaM = model.get("delta_m") ?? 0.08;
    let effCoupling = model.get("eff_coupling") ?? 4.0;

    const xGrid = [];
    for (let x = 2.0; x <= 60.0; x += 0.5) xGrid.push(x);

    function calcCoann(m, delta, boost) {
      const xF = 25.0; // Benchmark freeze-out
      const boltzmannSupp = Math.pow(1.0 + delta, 1.5) * Math.exp(-delta * xF);
      const sigmaEffFactor = 1.0 + boost * boltzmannSupp;
      const omegaH2 = 0.120 / sigmaEffFactor;

      // Yields
      const yEq = xGrid.map(x => 0.0023 * Math.pow(x, 1.5) * Math.exp(-x));
      const freezeIdx = d3.bisector(d => d).left(xGrid, xF);
      const yEqFreeze = yEq[Math.min(yEq.length - 1, freezeIdx)];

      // Curves: with vs without co-annihilation
      const yStandard = xGrid.map((x, i) => {
        if (x <= xF) return yEq[i];
        const f = Math.exp(-(x - xF) / 3.0);
        return yEqFreeze * 1.5 * (1.0 - f) + yEq[i] * f;
      });

      const yCoann = xGrid.map((x, i) => {
        if (x <= xF) return yEq[i];
        const f = Math.exp(-(x - xF) / 3.0);
        return (yEqFreeze * 1.5 / sigmaEffFactor) * (1.0 - f) + yEq[i] * f;
      });

      return { xF, boltzmannSupp, sigmaEffFactor, omegaH2, yEq, yStandard, yCoann };
    }

    // Top Controls
    const controls = document.createElement("div");
    controls.className = "coann-controls";
    controls.innerHTML = `
      <div class="coann-slider-group">
        <label for="coann-m-slider">LSP Mass m_χ (GeV): <strong id="lbl-coann-m">${mChi.toFixed(0)}</strong></label>
        <input type="range" class="coann-slider" id="coann-m-slider" min="50" max="1000" step="25" value="${mChi}">
      </div>
      <div class="coann-slider-group">
        <label for="coann-dm-slider">Splitting Δm/m_χ: <strong id="lbl-coann-dm">${(deltaM * 100).toFixed(1)}%</strong></label>
        <input type="range" class="coann-slider" id="coann-dm-slider" min="0.01" max="0.30" step="0.01" value="${deltaM}">
      </div>
      <div class="coann-slider-group">
        <label for="coann-boost-slider">Coupling Boost: <strong id="lbl-coann-boost">${effCoupling.toFixed(1)}×</strong></label>
        <input type="range" class="coann-slider" id="coann-boost-slider" min="0.5" max="10.0" step="0.5" value="${effCoupling}">
      </div>
      <div class="coann-stats-card">
        <div class="coann-stat-badge">Boltzmann Factor e^(-Δx): <strong id="val-coann-supp">—</strong></div>
        <div class="coann-stat-badge">⟨σv⟩_eff Enhancement: <strong id="val-coann-boost">—</strong></div>
        <div class="coann-stat-badge">Computed Ω_χ h²: <strong id="val-coann-omega">—</strong></div>
        <div id="badge-coann-status" class="coann-status-badge"></div>
      </div>
    `;
    container.appendChild(controls);

    const sliderM = controls.querySelector("#coann-m-slider");
    const sliderDm = controls.querySelector("#coann-dm-slider");
    const sliderBoost = controls.querySelector("#coann-boost-slider");
    const lblM = controls.querySelector("#lbl-coann-m");
    const lblDm = controls.querySelector("#lbl-coann-dm");
    const lblBoost = controls.querySelector("#lbl-coann-boost");
    const valSupp = controls.querySelector("#val-coann-supp");
    const valBoost = controls.querySelector("#val-coann-boost");
    const valOmega = controls.querySelector("#val-coann-omega");
    const badgeStatus = controls.querySelector("#badge-coann-status");

    // D3 Setup
    const margin = { top: 25, right: 30, bottom: 40, left: 65 };
    const width = 680 - margin.left - margin.right;
    const height = 300 - margin.top - margin.bottom;

    const svg = d3.select(container)
      .append("svg")
      .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
      .attr("class", "coann-svg")
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const xScale = d3.scaleLinear().domain([2, 60]).range([0, width]);
    const yScale = d3.scaleLog().domain([1e-18, 1e-2]).range([height, 0]);

    // Gridlines & Axes
    svg.append("g").attr("class", "grid")
      .call(d3.axisLeft(yScale).tickSize(-width).ticks(8).tickFormat(""));
    svg.append("g").attr("class", "grid")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickSize(-height).ticks(8).tickFormat(""));

    svg.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).ticks(8));
    svg.append("g")
      .call(d3.axisLeft(yScale).ticks(8, "~e"));

    svg.append("text")
      .attr("x", width / 2).attr("y", height + 34)
      .attr("text-anchor", "middle")
      .attr("font-size", "11px").attr("font-weight", "600").attr("fill", "#4b5563")
      .text("Time Parameter x = m_χ / T");

    svg.append("text")
      .attr("transform", "rotate(-90)")
      .attr("x", -height / 2).attr("y", -50)
      .attr("text-anchor", "middle")
      .attr("font-size", "11px").attr("font-weight", "600").attr("fill", "#4b5563")
      .text("Comoving Yield Y(x)");

    // Paths
    const pathEq = svg.append("path").attr("fill", "none").attr("stroke", "#9ca3af").attr("stroke-width", 1.8).attr("stroke-dasharray", "3,3");
    const pathStd = svg.append("path").attr("fill", "none").attr("stroke", "#ef4444").attr("stroke-width", 2.2).attr("stroke-dasharray", "4,3");
    const pathCoann = svg.append("path").attr("fill", "none").attr("stroke", "#059669").attr("stroke-width", 2.8);

    // Legend
    const legend = svg.append("g").attr("transform", `translate(${width - 240}, 10)`);
    const legItems = [
      { label: "Equilibrium Track Y_eq", color: "#9ca3af", dash: "3,3" },
      { label: "Without Co-Annihilation (Overclosing)", color: "#ef4444", dash: "4,3" },
      { label: "With Co-Annihilation (Target Relic)", color: "#059669", dash: "none" }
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

    function updateVisuals(m, dM, boost) {
      const { boltzmannSupp, sigmaEffFactor, omegaH2, yEq, yStandard, yCoann } = calcCoann(m, dM, boost);

      pathEq.attr("d", lineGen(yEq));
      pathStd.attr("d", lineGen(yStandard));
      pathCoann.attr("d", lineGen(yCoann));

      valSupp.textContent = boltzmannSupp.toFixed(3);
      valBoost.textContent = `${sigmaEffFactor.toFixed(2)}×`;
      valOmega.textContent = omegaH2.toFixed(3);

      if (Math.abs(omegaH2 - 0.120) <= 0.02) {
        badgeStatus.className = "coann-status-badge exact";
        badgeStatus.textContent = "✓ Ideal Cosmological Relic: Ω h² ≈ 0.120";
      } else if (omegaH2 > 0.14) {
        badgeStatus.className = "coann-status-badge over";
        badgeStatus.textContent = "⚠ Overclosing: Partner Too Heavy / Decoupled";
      } else {
        badgeStatus.className = "coann-status-badge under";
        badgeStatus.textContent = "⚠ Underabundant: Annihilation Over-Boosted";
      }
    }

    updateVisuals(mChi, deltaM, effCoupling);

    sliderM.addEventListener("input", (e) => {
      mChi = parseFloat(e.target.value);
      lblM.textContent = mChi.toFixed(0);
      updateVisuals(mChi, deltaM, effCoupling);
      model.set("m_chi", mChi);
      model.save_changes();
    });

    sliderDm.addEventListener("input", (e) => {
      deltaM = parseFloat(e.target.value);
      lblDm.textContent = `${(deltaM * 100).toFixed(1)}%`;
      updateVisuals(mChi, deltaM, effCoupling);
      model.set("delta_m", deltaM);
      model.save_changes();
    });

    sliderBoost.addEventListener("input", (e) => {
      effCoupling = parseFloat(e.target.value);
      lblBoost.textContent = `${effCoupling.toFixed(1)}×`;
      updateVisuals(mChi, deltaM, effCoupling);
      model.set("eff_coupling", effCoupling);
      model.save_changes();
    });
  }
};
