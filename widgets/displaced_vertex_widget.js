import * as d3 from "https://esm.sh/d3@7";

export default {
  render({ model, el }) {
    el.innerHTML = "";

    const container = document.createElement("div");
    container.className = "disp-vertex-widget-container";
    el.appendChild(container);

    let mA = model.get("m_a") ?? 0.8; // GeV, 0.2 to 5.0
    let logEps = model.get("log_eps") ?? -4.5; // -7.0 to -3.0
    let gamma = model.get("gamma_boost") ?? 15.0; // 5 to 30

    function calcDecay(m, lEps, g) {
      const eps = Math.pow(10, lEps);
      // c*tau in mm = 0.81 mm * (1e-4 / eps)^2 * (1 GeV / m_A)
      const ctauMm = 0.81 * Math.pow(1e-4 / eps, 2) * (1.0 / m);
      const ctauM = ctauMm / 1000.0;
      const beta = Math.sqrt(Math.max(0.01, 1.0 - 1.0 / (g * g)));
      const decayLengthM = g * beta * ctauM; // in lab frame

      // Fractions in detector regions: P(r < R) = 1 - e^(-R / d)
      const pBeam = 1.0 - Math.exp(-0.03 / Math.max(1e-6, decayLengthM));
      const pPixel = (1.0 - Math.exp(-0.30 / Math.max(1e-6, decayLengthM))) - pBeam;
      const pOuter = (1.0 - Math.exp(-1.10 / Math.max(1e-6, decayLengthM))) - (pBeam + pPixel);
      const pEscape = Math.exp(-1.10 / Math.max(1e-6, decayLengthM));

      return { ctauMm, decayLengthM, pBeam, pPixel, pOuter, pEscape };
    }

    // Top Controls
    const controls = document.createElement("div");
    controls.className = "disp-vertex-controls";
    controls.innerHTML = `
      <div class="disp-vertex-slider-group">
        <label for="dv-m-slider">Mediator m_A': <strong id="lbl-dv-m">${mA.toFixed(2)}</strong> GeV</label>
        <input type="range" class="disp-vertex-slider" id="dv-m-slider" min="0.2" max="5.0" step="0.1" value="${mA}">
      </div>
      <div class="disp-vertex-slider-group">
        <label for="dv-eps-slider">Kinetic Mixing log₁₀(ε): <strong id="lbl-dv-eps">${logEps.toFixed(1)}</strong></label>
        <input type="range" class="disp-vertex-slider" id="dv-eps-slider" min="-7.0" max="-3.0" step="0.2" value="${logEps}">
      </div>
      <div class="disp-vertex-slider-group">
        <label for="dv-gamma-slider">Lorentz Boost γ: <strong id="lbl-dv-gamma">${gamma.toFixed(0)}</strong></label>
        <input type="range" class="disp-vertex-slider" id="dv-gamma-slider" min="5" max="30" step="1" value="${gamma}">
      </div>
      <div class="disp-vertex-stats-card">
        <div class="disp-vertex-stat-badge">Proper cτ: <strong id="val-dv-ctau">—</strong></div>
        <div class="disp-vertex-stat-badge">Lab Decay Length d: <strong id="val-dv-d">—</strong></div>
        <div id="badge-dv-status" class="disp-vertex-status-badge"></div>
      </div>
    `;
    container.appendChild(controls);

    const sliderM = controls.querySelector("#dv-m-slider");
    const sliderEps = controls.querySelector("#dv-eps-slider");
    const sliderG = controls.querySelector("#dv-gamma-slider");
    const lblM = controls.querySelector("#lbl-dv-m");
    const lblEps = controls.querySelector("#lbl-dv-eps");
    const lblG = controls.querySelector("#lbl-dv-gamma");
    const valCtau = controls.querySelector("#val-dv-ctau");
    const valD = controls.querySelector("#val-dv-d");
    const badgeStatus = controls.querySelector("#badge-dv-status");

    // D3 Setup (Two side-by-side visualizations: Left = Radial Detector Layout, Right = Subdetector Probability Bar)
    const margin = { top: 20, right: 30, bottom: 30, left: 40 };
    const width = 680 - margin.left - margin.right;
    const height = 300 - margin.top - margin.bottom;

    const svg = d3.select(container)
      .append("svg")
      .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
      .attr("class", "disp-vertex-svg")
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Left sub-panel: Detector Rings (Center at cx=140, cy=125, max radius R=115)
    const dCx = 140;
    const dCy = 125;
    const maxR = 115; // Represents 1.2 meters
    const scaleR = d3.scaleLinear().domain([0, 1.2]).range([0, maxR]);

    const detGroup = svg.append("g");

    // Concentric detector layers
    // Calorimeter (> 1.1m)
    detGroup.append("circle").attr("cx", dCx).attr("cy", dCy).attr("r", scaleR(1.2)).attr("fill", "#fed7aa").attr("stroke", "#f97316").attr("stroke-width", 1.5);
    // Outer Tracker (0.3m to 1.1m)
    detGroup.append("circle").attr("cx", dCx).attr("cy", dCy).attr("r", scaleR(1.1)).attr("fill", "#e9d5ff").attr("stroke", "#a855f7").attr("stroke-width", 1.5);
    // Pixel Tracker (0.03m to 0.3m)
    detGroup.append("circle").attr("cx", dCx).attr("cy", dCy).attr("r", scaleR(0.3)).attr("fill", "#bae6fd").attr("stroke", "#0284c7").attr("stroke-width", 1.5);
    // Beam Pipe (< 0.03m)
    detGroup.append("circle").attr("cx", dCx).attr("cy", dCy).attr("r", scaleR(0.06)).attr("fill", "#ffffff").attr("stroke", "#475569").attr("stroke-width", 1.5);

    detGroup.append("text").attr("x", dCx).attr("y", dCy + maxR + 18).attr("text-anchor", "middle").attr("font-size", "11px").attr("font-weight", "600").attr("fill", "#4b5563").text("LHC Transverse Detector Geometry");

    // Simulated Vertex Tracks Group
    const tracksGroup = detGroup.append("g");

    // Right sub-panel: Decay Probability Bar Chart
    const barX = 310;
    const barW = width - barX - 10;
    const barH = 180;
    const barGroup = svg.append("g").attr("transform", `translate(${barX}, 20)`);

    barGroup.append("text").attr("x", barW / 2).attr("y", -8).attr("text-anchor", "middle").attr("font-size", "11px").attr("font-weight", "700").attr("fill", "#374151").text("Fraction of Decays per Subdetector");

    const categories = ["Beam Pipe (<3cm)", "Pixel (3-30cm)", "Outer (30-110cm)", "Escapes (>1.1m)"];
    const colors = ["#94a3b8", "#0284c7", "#8b5cf6", "#f59e0b"];
    const yBarScale = d3.scaleBand().domain(categories).range([0, barH]).padding(0.25);
    const xBarScale = d3.scaleLinear().domain([0, 1.0]).range([0, barW]);

    barGroup.append("g").call(d3.axisLeft(yBarScale));
    barGroup.append("g").attr("transform", `translate(0, ${barH})`).call(d3.axisBottom(xBarScale).ticks(5, "%"));

    const bars = barGroup.selectAll(".prob-bar")
      .data([0, 0, 0, 0])
      .enter()
      .append("rect")
      .attr("class", "prob-bar")
      .attr("y", (d, i) => yBarScale(categories[i]))
      .attr("x", 0)
      .attr("height", yBarScale.bandwidth())
      .attr("fill", (d, i) => colors[i])
      .attr("rx", 3);

    const barTexts = barGroup.selectAll(".prob-txt")
      .data([0, 0, 0, 0])
      .enter()
      .append("text")
      .attr("class", "prob-txt")
      .attr("y", (d, i) => yBarScale(categories[i]) + yBarScale.bandwidth() / 2 + 3.5)
      .attr("font-size", "10px").attr("font-weight", "600").attr("fill", "#1f2937");

    // Generate random seed angles for simulated tracks
    const trackAngles = [];
    for (let i = 0; i < 40; i++) trackAngles.push(Math.random() * 2 * Math.PI);

    function updateVisuals(m, lEps, g) {
      const { ctauMm, decayLengthM, pBeam, pPixel, pOuter, pEscape } = calcDecay(m, lEps, g);

      // Readouts
      if (ctauMm < 0.1) {
        valCtau.textContent = `${(ctauMm * 1000).toFixed(1)} μm`;
      } else if (ctauMm < 1000) {
        valCtau.textContent = `${ctauMm.toFixed(2)} mm`;
      } else {
        valCtau.textContent = `${(ctauMm / 1000).toFixed(2)} m`;
      }

      if (decayLengthM < 0.01) {
        valD.textContent = `${(decayLengthM * 100).toFixed(2)} cm`;
      } else if (decayLengthM < 10) {
        valD.textContent = `${decayLengthM.toFixed(2)} m`;
      } else {
        valD.textContent = `${(decayLengthM).toFixed(0)} m (Long-Lived)`;
      }

      // Status badge
      const pDisplaced = pPixel + pOuter;
      if (pBeam > 0.65) {
        badgeStatus.className = "disp-vertex-status-badge prompt";
        badgeStatus.textContent = "PROMPT DECAYS (Inside Beam Pipe): Standard Collider Resonance Search";
      } else if (pDisplaced > 0.40) {
        badgeStatus.className = "disp-vertex-status-badge displaced";
        badgeStatus.textContent = "✨ GOLDEN REGIME: Clean Displaced Vertices in Pixel & Tracker!";
      } else {
        badgeStatus.className = "disp-vertex-status-badge escaped";
        badgeStatus.textContent = "ESCAPING PARTICLES: Decays Outside Detector (Missing Energy / MET)";
      }

      // Update Bar Chart
      const probs = [pBeam, pPixel, pOuter, pEscape];
      bars.data(probs)
        .attr("width", d => xBarScale(d));

      barTexts.data(probs)
        .attr("x", d => Math.max(5, xBarScale(d) + 5))
        .text(d => `${(d * 100).toFixed(1)}%`);

      // Update Simulated Tracks
      tracksGroup.selectAll("*").remove();
      trackAngles.forEach((angle, idx) => {
        // Sample exponential decay: r = -d * ln(U)
        const u = (idx + 0.5) / trackAngles.length;
        const decayR = -decayLengthM * Math.log(u);
        const clampedR = Math.min(1.2, decayR);
        const endPixR = scaleR(clampedR);

        const xEnd = dCx + endPixR * Math.cos(angle);
        const yEnd = dCy + endPixR * Math.sin(angle);

        // Track ray
        tracksGroup.append("line")
          .attr("x1", dCx).attr("y1", dCy)
          .attr("x2", xEnd).attr("y2", yEnd)
          .attr("stroke", "#6b7280").attr("stroke-width", 1).attr("stroke-dasharray", "2,2").attr("stroke-opacity", 0.6);

        // Vertex marker
        if (decayR <= 1.2) {
          tracksGroup.append("circle")
            .attr("cx", xEnd).attr("cy", yEnd).attr("r", 3.5)
            .attr("fill", decayR < 0.03 ? "#ef4444" : (decayR < 0.3 ? "#0284c7" : "#8b5cf6"))
            .attr("stroke", "#ffffff").attr("stroke-width", 1);
        }
      });
    }

    updateVisuals(mA, logEps, gamma);

    sliderM.addEventListener("input", (e) => {
      mA = parseFloat(e.target.value);
      lblM.textContent = mA.toFixed(2);
      updateVisuals(mA, logEps, gamma);
      model.set("m_a", mA);
      model.save_changes();
    });

    sliderEps.addEventListener("input", (e) => {
      logEps = parseFloat(e.target.value);
      lblEps.textContent = logEps.toFixed(1);
      updateVisuals(mA, logEps, gamma);
      model.set("log_eps", logEps);
      model.save_changes();
    });

    sliderG.addEventListener("input", (e) => {
      gamma = parseFloat(e.target.value);
      lblG.textContent = gamma.toFixed(0);
      updateVisuals(mA, logEps, gamma);
      model.set("gamma_boost", gamma);
      model.save_changes();
    });
  }
};
