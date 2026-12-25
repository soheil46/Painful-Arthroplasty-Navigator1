
"use strict";

/* =========================================================
   PAINFUL ARTHROPLASTY NAVIGATOR
   PAN MVP - Unified Build
   AI-assisted design by Soheil Mehdipoor

   Local browser-based clinical decision support.
   No backend, database, external API or automatic storage.
========================================================= */

/* =========================
   1. CORE CONFIGURATION
========================= */

const PAN_VERSION = "3.0.0";

const PAN_STATE = {
  initialized: false,
  selectedJoint: null,
  assessment: null,
  report: null,
  reportLanguage: "en",
  voiceRecognition: null,
  voiceTarget: null
};

const PAN_JOINTS = {
  TKA: {
    name: "Total Knee Arthroplasty",
    short: "TKA",
    description: "Painful total knee arthroplasty evaluation."
  },
  THA: {
    name: "Total Hip Arthroplasty",
    short: "THA",
    description: "Painful total hip arthroplasty evaluation."
  },
  TSA: {
    name: "Total Shoulder Arthroplasty",
    short: "TSA",
    description: "Painful anatomic shoulder arthroplasty evaluation."
  },
  RSA: {
    name: "Reverse Shoulder Arthroplasty",
    short: "RSA",
    description: "Painful reverse shoulder arthroplasty evaluation."
  }
};

const PAN_DIAGNOSES = {
  infection: "Periprosthetic joint infection",
  asepticLoosening: "Aseptic loosening",
  instability: "Instability",
  malposition: "Component malposition",
  polyethyleneWear: "Polyethylene wear",
  periprostheticFracture: "Periprosthetic fracture",
  arthrofibrosis: "Arthrofibrosis / stiffness",
  extensorMechanism: "Extensor mechanism dysfunction",
  patellofemoral: "Patellofemoral disorder",
  osteolysis: "Osteolysis",
  abductorDeficiency: "Abductor mechanism deficiency",
  iliopsoas: "Iliopsoas impingement",
  adverseLocalTissueReaction: "Adverse local tissue reaction",
  rotatorCuff: "Rotator cuff dysfunction",
  subscapularis: "Subscapularis dysfunction",
  glenoidFailure: "Glenoid component failure",
  acromialFracture: "Acromial / scapular spine fracture",
  deltoidDeficiency: "Deltoid dysfunction",
  neurologic: "Neurologic cause",
  referredPain: "Referred pain",
  other: "Other cause"
};

/* =========================
   2. BASIC UTILITIES
========================= */

function pan$(id) {
  return document.getElementById(id);
}

function panValue(id) {
  const element = pan$(id);
  if (!element) return "";
  return String(element.value ?? "").trim();
}

function panChecked(id) {
  const element = pan$(id);
  return !!(element && element.checked);
}

function panNumber(id) {
  const value = panValue(id);
  if (value === "") return null;

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function panEscape(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function panSetText(id, value) {
  const element = pan$(id);
  if (element) element.textContent = value ?? "";
}

function panShow(id) {
  const element = pan$(id);
  if (element) element.classList.remove("hidden");
}

function panHide(id) {
  const element = pan$(id);
  if (element) element.classList.add("hidden");
}

function panNormalize(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

function panIsYes(value) {
  return [
    "yes",
    "positive",
    "present",
    "true",
    "1",
    "بله",
    "مثبت",
    "وجوددارد"
  ].includes(panNormalize(value));
}

function panIsNo(value) {
  return [
    "no",
    "negative",
    "absent",
    "false",
    "0",
    "خیر",
    "منفی",
    "وجودندارد"
  ].includes(panNormalize(value));
}

function panIsUnassessed(value) {
  const normalized = panNormalize(value);

  return [
    "",
    "unknown",
    "notassessed",
    "notavailable",
    "na",
    "n/a",
    "ندارد",
    "نامشخص",
    "بررسینشده"
  ].includes(normalized);
}

function panRadioValue(name) {
  const selected = document.querySelector(
    'input[name="' + name + '"]:checked'
  );

  return selected ? selected.value : "";
}

function panSafeArray(value) {
  return Array.isArray(value) ? value : [];
}

function panUnique(items) {
  return [...new Set(panSafeArray(items))];
}

/* =========================
   3. DYNAMIC FIELD HELPERS
========================= */

function panSelectField(id, label, options, help = "") {
  const optionHTML = options.map(option => {
    const value = typeof option === "string"
      ? option
      : option.value;

    const text = typeof option === "string"
      ? option
      : option.label;

    return `
      <option value="${panEscape(value)}">
        ${panEscape(text)}
      </option>
    `;
  }).join("");

  return `
    <div class="form-field">
      <label for="${panEscape(id)}">
        ${panEscape(label)}
      </label>
      <select id="${panEscape(id)}">
        <option value="unknown">Not assessed / Unknown</option>
        ${optionHTML}
      </select>
      ${help ? `<small>${panEscape(help)}</small>` : ""}
    </div>
  `;
}

function panNumberField(
  id,
  label,
  placeholder = "",
  help = ""
) {
  return `
    <div class="form-field">
      <label for="${panEscape(id)}">
        ${panEscape(label)}
      </label>
      <input
        type="number"
        id="${panEscape(id)}"
        step="any"
        placeholder="${panEscape(placeholder)}"
      >
      ${help ? `<small>${panEscape(help)}</small>` : ""}
    </div>
  `;
}

function panTextField(
  id,
  label,
  placeholder = ""
) {
  return `
    <div class="form-field">
      <label for="${panEscape(id)}">
        ${panEscape(label)}
      </label>
      <input
        type="text"
        id="${panEscape(id)}"
        placeholder="${panEscape(placeholder)}"
      >
    </div>
  `;
}

function panSection(title, content) {
  return `
    <section class="form-section">
      <h3>${panEscape(title)}</h3>
      <div class="form-grid">
        ${content}
      </div>
    </section>
  `;
}

/* =========================
   4. JOINT SELECTION
========================= */

function panUpdateJointButtonState() {
  document.querySelectorAll(".joint-button").forEach(button => {
    const isSelected =
      button.dataset.joint === PAN_STATE.selectedJoint ||
      button.getAttribute("data-joint") === PAN_STATE.selectedJoint;

    button.classList.toggle("active", isSelected);
    button.setAttribute(
      "aria-pressed",
      isSelected ? "true" : "false"
    );
  });
}

function panSelectJoint(joint) {
  if (!PAN_JOINTS[joint]) {
    console.error("PAN: Invalid joint selection:", joint);
    return;
  }

  PAN_STATE.selectedJoint = joint;
  PAN_STATE.assessment = null;
  PAN_STATE.report = null;

  panUpdateJointButtonState();

  panSetText(
    "selectedJointTitle",
    PAN_JOINTS[joint].name
  );

  panSetText(
    "selectedJointDescription",
    PAN_JOINTS[joint].description
  );

  panRenderJointModule(joint);
  panRenderDiagnosisOptions(joint);

  panShow("assessmentPanel");
  panHide("resultsPanel");
  panHide("finalReport");

  const panel = pan$("assessmentPanel");
  if (panel) {
    panel.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }
}

/* =========================
   5. JOINT-SPECIFIC FIELDS
========================= */

function panRenderJointModule(joint) {
  const container = pan$("jointSpecificFields");
  if (!container) return;

  let html = "";

  if (joint === "TKA") {
    html = panSection(
      "Knee-specific assessment",
      panSelectField("kneePainLocation", "Pain location", [
        "Anterior",
        "Medial",
        "Lateral",
        "Posterior",
        "Diffuse",
        "Peripatellar"
      ]) +
      panSelectField("kneeInstability", "Instability symptoms", [
        "No",
        "Yes",
        "Occasional",
        "During stair descent",
        "During walking"
      ]) +
      panSelectField("kneeExtensor", "Extensor mechanism", [
        "Intact",
        "Extensor lag",
        "Unable to perform straight leg raise",
        "Disrupted"
      ]) +
      panSelectField("kneePatella", "Patellar tracking", [
        "Central",
        "Maltracking",
        "Subluxation",
        "Dislocation"
      ]) +
      panSelectField("kneeROM", "Range of motion", [
        "Functional",
        "Restricted flexion",
        "Restricted extension",
        "Flexion contracture",
        "Severely restricted"
      ]) +
      panSelectField("kneeEffusion", "Effusion", [
        "No",
        "Mild",
        "Moderate",
        "Severe"
      ])
    );
  }

  if (joint === "THA") {
    html = panSection(
      "Hip-specific assessment",
      panSelectField("hipPainLocation", "Pain location", [
        "Groin",
        "Thigh",
        "Buttock",
        "Lateral hip",
        "Diffuse"
      ]) +
      panSelectField("hipStartUpPain", "Start-up pain", [
        "No",
        "Yes",
        "Unknown"
      ]) +
      panSelectField("hipInstability", "Instability / dislocation", [
        "No",
        "Yes",
        "Subluxation symptoms",
        "History of dislocation"
      ]) +
      panSelectField("hipAbductor", "Abductor function", [
        "Normal",
        "Weakness",
        "Trendelenburg gait",
        "Suspected tear"
      ]) +
      panSelectField("hipLegLength", "Leg length discrepancy", [
        "None",
        "Shortening",
        "Lengthening",
        "Not assessed"
      ]) +
      panSelectField("hipIliopsoas", "Iliopsoas-related symptoms", [
        "No",
        "Pain with resisted flexion",
        "Pain with active hip flexion",
        "Suspected impingement"
      ])
    );
  }

  if (joint === "TSA") {
    html = panSection(
      "Anatomic shoulder-specific assessment",
      panSelectField("shoulderCuff", "Rotator cuff status", [
        "Intact",
        "Weakness",
        "Suspected tear",
        "Confirmed tear",
        "Not assessed"
      ]) +
      panSelectField("shoulderSubscap", "Subscapularis function", [
        "Intact",
        "Weakness",
        "Suspected insufficiency",
        "Confirmed failure",
        "Not assessed"
      ]) +
      panSelectField("shoulderInstability", "Glenohumeral stability", [
        "Stable",
        "Anterior instability",
        "Posterior instability",
        "Superior migration",
        "Not assessed"
      ]) +
      panSelectField("shoulderGlenoid", "Glenoid component status", [
        "Apparently stable",
        "Suspected loosening",
        "Migration",
        "Osteolysis",
        "Not assessed"
      ]) +
      panSelectField("shoulderROM", "Range of motion", [
        "Functional",
        "Restricted active motion",
        "Restricted passive motion",
        "Both restricted"
      ])
    );
  }

  if (joint === "RSA") {
    html = panSection(
      "Reverse shoulder-specific assessment",
      panSelectField("rsaDeltoid", "Deltoid function", [
        "Intact",
        "Weakness",
        "Partial dysfunction",
        "Complete dysfunction",
        "Not assessed"
      ]) +
      panSelectField("rsaAxillary", "Axillary nerve status", [
        "Intact",
        "Sensory deficit",
        "Motor deficit",
        "Combined deficit",
        "Not assessed"
      ]) +
      panSelectField("rsaAcromion", "Acromion / scapular spine", [
        "No suspected fracture",
        "Acromial tenderness",
        "Suspected fracture",
        "Confirmed fracture",
        "Not assessed"
      ]) +
      panSelectField("rsaInstability", "Instability", [
        "No",
        "Yes",
        "Recurrent dislocation",
        "Not assessed"
      ]) +
      panSelectField("rsaHumeral", "Humeral component", [
        "Apparently stable",
        "Suspected loosening",
        "Migration",
        "Osteolysis",
        "Not assessed"
      ]) +
      panSelectField("rsaROM", "Range of motion", [
        "Functional",
        "Restricted active motion",
        "Restricted passive motion",
        "Both restricted"
      ])
    );
  }

  container.innerHTML = html;
}

/* =========================
   6. DIAGNOSIS OPTIONS
========================= */

function panRenderDiagnosisOptions(joint) {
  const container = pan$("diagnosisOptions");
  if (!container) return;

  const common = [
    "infection",
    "asepticLoosening",
    "instability",
    "malposition",
    "periprostheticFracture",
    "arthrofibrosis",
    "osteolysis",
    "neurologic",
    "referredPain",
    "other"
  ];

  const specific = {
    TKA: [
      "polyethyleneWear",
      "extensorMechanism",
      "patellofemoral"
    ],
    THA: [
      "polyethyleneWear",
      "abductorDeficiency",
      "iliopsoas",
      "adverseLocalTissueReaction"
    ],
    TSA: [
      "rotatorCuff",
      "subscapularis",
      "glenoidFailure"
    ],
    RSA: [
      "deltoidDeficiency",
      "acromialFracture",
      "glenoidFailure"
    ]
  };

  const diagnoses = panUnique([
    ...common,
    ...(specific[joint] || [])
  ]);

  container.innerHTML = diagnoses.map(key => `
    <label class="diagnosis-option">
      <input
        type="checkbox"
        name="panDiagnosis"
        value="${panEscape(key)}"
      >
      <span>${panEscape(PAN_DIAGNOSES[key])}</span>
    </label>
  `).join("");
}

/* =========================
   END OF PART 1
   Do not add another script tag.
========================= */
/* =========================================================
   PART 2 - DATA COLLECTION & PJI ENGINE
========================================================= */

/* =========================
   7. PATIENT AND IMPLANT DATA
========================= */

function panCollectJointFindings() {
  const ids = [
    "kneePainLocation",
    "kneeInstability",
    "kneeExtensor",
    "kneePatella",
    "kneeROM",
    "kneeEffusion",

    "hipPainLocation",
    "hipStartUpPain",
    "hipInstability",
    "hipAbductor",
    "hipLegLength",
    "hipIliopsoas",

    "shoulderCuff",
    "shoulderSubscap",
    "shoulderInstability",
    "shoulderGlenoid",
    "shoulderROM",

    "rsaDeltoid",
    "rsaAxillary",
    "rsaAcromion",
    "rsaInstability",
    "rsaHumeral",
    "rsaROM"
  ];

  const findings = {};

  ids.forEach(id => {
    const element = pan$(id);
    if (element) findings[id] = element.value;
  });

  return findings;
}

function panCollectDiagnoses() {
  return Array.from(
    document.querySelectorAll(
      'input[name="panDiagnosis"]:checked'
    )
  ).map(input => input.value);
}

function panCollectBaseData() {
  return {
    joint: PAN_STATE.selectedJoint,

    patient: {
      age: panNumber("patientAge"),
      sex: panValue("patientSex"),
      surgeryDate: panValue("surgeryDate"),
      implantType: panValue("implantType"),
      implantFixation: panValue("implantFixation"),
      implantManufacturer: panValue("implantManufacturer"),
      implantModel: panValue("implantModel"),
      previousRevision: panValue("previousRevision")
    },

    pain: {
      onset: panValue("painOnset"),
      duration: panValue("painDuration"),
      severity: panNumber("painSeverity"),
      pattern: panValue("painPattern"),
      location: panValue("painLocation"),
      progression: panValue("painProgression"),
      notes: panValue("painNotes")
    },

    clinical: {
      fever: panValue("fever"),
      woundDrainage: panValue("woundDrainage"),
      erythema: panValue("erythema"),
      swelling: panValue("swelling"),
      comments: panValue("clinicalComments")
    },

    infection: {
      esr: panNumber("esr"),
      crp: panNumber("crp"),
      aspiration: panNormalize(panValue("aspiration")),
      synovialWBC: panNumber("synovialWBC"),
      synovialPMN: panNumber("synovialPMN"),
      culture: panNormalize(panValue("culture")),
      cultureOrganism: panValue("cultureOrganism"),
      notes: panValue("infectionNotes")
    },

    imaging: {
      xray: panValue("xray"),
      ct: panValue("ct"),
      other: panValue("otherImaging"),
      notes: panValue("imagingNotes")
    },

    jointFindings: panCollectJointFindings(),

    selectedDiagnoses: panCollectDiagnoses(),

    differentialReview: panValue("differentialReview"),

    additionalTests: panValue("additionalTests"),

    clinicalSynthesis: panValue("clinicalSynthesis"),

    assessmentStatus: panValue("assessmentStatus"),

    surgeonDecision: panValue("surgeonDecision"),

    treatmentPlanning: panValue("treatmentPlanning")
  };
}

/* =========================
   8. PJI EXTRA DATA
========================= */

function panCollectPJIExtraData() {
  const ids = [
    "panSinusTract",
    "panTwoCulturesSameOrganism",
    "panDdim",
    "panAlphaDefensin",
    "panLeukocyteEsterase",
    "panSynovialCRP",
    "panFrozenSection",
    "panIntraopPurulence",
    "panSinglePositiveCulture",
    "panHumeralOsteolysis",
    "panHumeralLoosening",
    "panAspirateCulture",
    "panCultureSampleCount",
    "panPositiveSampleCount",
    "panSameOrganismCultures"
  ];

  const result = {};

  ids.forEach(id => {
    const element = pan$(id);
    result[id] = element ? String(element.value).trim() : "";
  });

  return result;
}

/* =========================
   9. PJI FIELD GENERATOR
========================= */

function panAddPJIFields() {
  if (pan$("panSinusTract")) return;

  const infectionSection = pan$("infectionNotes");
  if (!infectionSection) {
    console.warn("PAN: Infection section not found.");
    return;
  }

  const container = document.createElement("section");
  container.id = "panAdvancedPJIFields";
  container.className = "form-section";

  container.innerHTML = `
    <h3>Advanced PJI Assessment</h3>

    <p>
      Complete only the tests that have actually been performed.
      Unknown or unassessed findings must not be interpreted
      as negative.
    </p>

    <div class="form-grid">

      ${panSelectField(
        "panSinusTract",
        "Sinus tract communicating with joint",
        ["Yes", "No"]
      )}

      ${panSelectField(
        "panTwoCulturesSameOrganism",
        "Two or more positive cultures with the same organism",
        ["Yes", "No"]
      )}

      ${panNumberField(
        "panDdim",
        "Serum D-dimer (ng/mL)",
        "Enter measured value"
      )}

      ${panSelectField(
        "panAlphaDefensin",
        "Synovial alpha-defensin",
        ["Positive", "Negative"]
      )}

      ${panSelectField(
        "panLeukocyteEsterase",
        "Synovial leukocyte esterase",
        [
          {value:"negative",label:"Negative"},
          {value:"trace",label:"Trace"},
          {value:"one_plus",label:"1+"},
          {value:"two_plus",label:"2+"}
        ]
      )}

      ${panNumberField(
        "panSynovialCRP",
        "Synovial CRP (mg/L)",
        "Enter measured value"
      )}

      ${panSelectField(
        "panFrozenSection",
        "Intraoperative histology / frozen section",
        ["Positive", "Negative", "Not available"]
      )}

      ${panSelectField(
        "panIntraopPurulence",
        "Intraoperative purulence",
        ["Yes", "No"]
      )}

      ${panSelectField(
        "panSinglePositiveCulture",
        "Single positive intraoperative culture",
        ["Yes", "No"]
      )}

      ${panSelectField(
        "panHumeralOsteolysis",
        "Shoulder: radiographic humeral osteolysis",
        ["Yes", "No"]
      )}

      ${panSelectField(
        "panHumeralLoosening",
        "Shoulder: intraoperative humeral component loosening",
        ["Yes", "No"]
      )}

      ${panSelectField(
        "panAspirateCulture",
        "Shoulder: aspiration culture",
        ["Positive", "Negative"]
      )}

      ${panNumberField(
        "panCultureSampleCount",
        "Shoulder: number of tissue samples collected",
        "e.g. 5"
      )}

      ${panNumberField(
        "panPositiveSampleCount",
        "Shoulder: number of positive tissue samples",
        "Enter number"
      )}

      ${panTextField(
        "panSameOrganismCultures",
        "Shoulder: organism / culture concordance",
        "Specify organism and concordance"
      )}

    </div>

    <p>
      Important: The shoulder pathway is descriptive and does
      not calculate an unverified weighted score.
    </p>
  `;

  infectionSection.closest(".form-section")
    ?.insertAdjacentElement("afterend", container);
}

/* =========================
   10. DATA QUALITY CHECK
========================= */

function panCheckDataQuality(data) {
  const missing = [];
  const warnings = [];

  if (!data.patient.age) {
    missing.push("Patient age");
  }

  if (!data.pain.onset) {
    missing.push("Pain onset");
  }

  if (!data.pain.location) {
    missing.push("Pain location");
  }

  if (data.infection.esr === null) {
    missing.push("ESR");
  }

  if (data.infection.crp === null) {
    missing.push("CRP");
  }

  if (panIsUnassessed(data.infection.aspiration)) {
    missing.push("Aspiration status");
  }

  if (
    data.infection.aspiration === "yes" &&
    data.infection.synovialWBC === null
  ) {
    warnings.push("Synovial WBC count not documented.");
  }

  if (
    data.infection.aspiration === "yes" &&
    data.infection.synovialPMN === null
  ) {
    warnings.push("Synovial PMN percentage not documented.");
  }

  if (
    data.infection.culture === "positive" &&
    !data.infection.cultureOrganism
  ) {
    warnings.push("Positive culture organism not specified.");
  }

  if (
    data.infection.culture === "unknown" ||
    data.infection.culture === ""
  ) {
    warnings.push("Culture result not assessed.");
  }

  return {
    complete: missing.length === 0,
    missing,
    warnings
  };
}

/* =========================
   11. PJI SCORING HELPERS
========================= */

function panPJIValue(data, key) {
  return data?.pjiExtra?.[key] ?? "";
}

function panAddScoreItem(items, label, value, points, assessed) {
  items.push({
    label,
    value,
    points,
    assessed: !!assessed
  });
}

function panGetDaysSinceSurgery(surgeryDate) {
  if (!surgeryDate) return null;

  const date = new Date(surgeryDate + "T00:00:00");
  if (Number.isNaN(date.getTime())) return null;

  const now = new Date();
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  const difference = today.getTime() - date.getTime();

  return Math.floor(difference / 86400000);
}

/* =========================
   12. ICM 2018 HIP / KNEE
========================= */

function panAssessICM2018(data) {
  const infection = data.infection;
  const extra = data.pjiExtra || {};

  const majorCriteria = [];

  if (panIsYes(extra.panSinusTract)) {
    majorCriteria.push(
      "Sinus tract communicating with the prosthesis"
    );
  }

  if (panIsYes(extra.panTwoCulturesSameOrganism)) {
    majorCriteria.push(
      "Two positive cultures with the same organism"
    );
  }

  if (majorCriteria.length > 0) {
    return {
      system: "2018 ICM Hip/Knee Criteria",
      classification: "Infected - Major Criterion",
      status: "infected",
      majorCriteria,
      preoperativeScore: null,
      finalScore: null,
      missing: [],
      evidence: majorCriteria,
      caveat:
        "A major criterion is present. Clinical and microbiological context remains essential."
    };
  }

  let preoperativeScore = 0;
  const preItems = [];
  const missing = [];

  function addPre(label, value, points, assessed) {
    panAddScoreItem(
      preItems,
      label,
      value,
      points,
      assessed
    );

    if (!assessed) {
      missing.push(label);
    } else {
      preoperativeScore += points;
    }
  }

  const crp = infection.crp;
  addPre(
    "Serum CRP >10 mg/L",
    crp,
    crp === null ? 0 : (crp > 10 ? 2 : 0),
    crp !== null
  );

  const ddim = extra.panDdim === ""
    ? null
    : Number(extra.panDdim);

  addPre(
    "Serum D-dimer >860 ng/mL",
    ddim,
    ddim === null || !Number.isFinite(ddim)
      ? 0
      : (ddim > 860 ? 2 : 0),
    ddim !== null && Number.isFinite(ddim)
  );

  const esr = infection.esr;
  addPre(
    "ESR >30 mm/h",
    esr,
    esr === null ? 0 : (esr > 30 ? 1 : 0),
    esr !== null
  );

  const synovialWBC = infection.synovialWBC;
  addPre(
    "Synovial WBC >3000 cells/µL",
    synovialWBC,
    synovialWBC === null
      ? 0
      : (synovialWBC > 3000 ? 3 : 0),
    synovialWBC !== null
  );

  const alpha = extra.panAlphaDefensin;
  addPre(
    "Positive alpha-defensin",
    alpha,
    panIsYes(alpha) ? 3 : 0,
    !panIsUnassessed(alpha)
  );

  const le = panNormalize(extra.panLeukocyteEsterase);
  addPre(
    "Leukocyte esterase ++",
    le,
    le === "twoplus" ? 3 : 0,
    !panIsUnassessed(le)
  );

  const pmn = infection.synovialPMN;
  addPre(
    "Synovial PMN >80%",
    pmn,
    pmn === null ? 0 : (pmn > 80 ? 2 : 0),
    pmn !== null
  );

  const synovialCRP = extra.panSynovialCRP === ""
    ? null
    : Number(extra.panSynovialCRP);

  addPre(
    "Synovial CRP >6.9 mg/L",
    synovialCRP,
    synovialCRP === null ||
      !Number.isFinite(synovialCRP)
      ? 0
      : (synovialCRP > 6.9 ? 1 : 0),
    synovialCRP !== null &&
      Number.isFinite(synovialCRP)
  );

  if (missing.length > 0) {
    return {
      system: "2018 ICM Hip/Knee Criteria",
      classification: "Incomplete preoperative assessment",
      status: "incomplete",
      majorCriteria: [],
      preoperativeScore,
      finalScore: null,
      preItems,
      missing,
      evidence: [],
      caveat:
        "Unassessed criteria are not negative. The preoperative score is provisional and cannot be used for final classification."
    };
  }

  if (preoperativeScore >= 6) {
    return {
      system: "2018 ICM Hip/Knee Criteria",
      classification: "Infected by preoperative ICM score",
      status: "infected",
      majorCriteria: [],
      preoperativeScore,
      finalScore: null,
      preItems,
      missing: [],
      evidence: preItems.filter(item => item.points > 0),
      caveat:
        "Preoperative score is 6 or greater. Interpret with the full clinical picture."
    };
  }

  if (preoperativeScore <= 1) {
    return {
      system: "2018 ICM Hip/Knee Criteria",
      classification:
        "Not infected by preoperative ICM score (0-1)",
      status: "notinfected",
      majorCriteria: [],
      preoperativeScore,
      finalScore: null,
      preItems,
      missing: [],
      evidence: [],
      caveat:
        "This is a preoperative classification only. It does not absolutely exclude PJI, particularly with low-virulence organisms or discordant clinical findings."
    };
  }

  
  /* Preoperative score 2-5:
     Indeterminate preoperative assessment.
     Intraoperative criteria must not be requested
     unless surgery has actually been performed. */

  return {
    system: "2018 ICM Hip/Knee Criteria",
    classification:
      "Possibly infected - indeterminate preoperative score (2-5)",
    status: "inconclusive",
    majorCriteria: [],
    preoperativeScore,
    intraoperativeScore: null,
    finalScore: null,
    preItems,
    intraItems: [],
    missing: [],
    evidence: preItems.filter(item => item.points > 0),
    caveat:
      "The preoperative score is indeterminate. Intraoperative criteria must only be assessed if surgery is performed. Do not interpret unavailable intraoperative findings as negative."
  };
}


/* =========================================================
   PART 3 - SHOULDER PJI & DIAGNOSTIC ENGINE
========================================================= */

/* =========================
   13. SHOULDER PJI ASSESSMENT
========================= */

function panAssessShoulder2025(data) {
  const infection = data.infection;
  const clinical = data.clinical;
  const extra = data.pjiExtra || {};

  const majorCriteria = [];
  const findings = [];
  const missing = [];

  if (panIsYes(extra.panSinusTract)) {
    majorCriteria.push(
      "Sinus tract communicating with the prosthesis"
    );
  } else if (panIsUnassessed(extra.panSinusTract)) {
    missing.push("Sinus tract assessment");
  }

  if (panIsYes(extra.panIntraopPurulence)) {
    majorCriteria.push(
      "Gross intra-articular purulence"
    );
  } else if (
    panIsUnassessed(extra.panIntraopPurulence)
  ) {
    missing.push("Intraoperative purulence assessment");
  }

  function addFinding(label, value, interpretation) {
    if (panIsUnassessed(value)) {
      missing.push(label);
      return;
    }

    findings.push({
      label,
      value,
      interpretation
    });
  }

  addFinding(
    "Erythema",
    clinical.erythema,
    panIsYes(clinical.erythema)
      ? "Positive clinical finding"
      : "No erythema documented"
  );

  addFinding(
    "Unexpected wound drainage",
    clinical.woundDrainage,
    panIsYes(clinical.woundDrainage)
      ? "Positive clinical finding"
      : "No unexpected drainage documented"
  );

  addFinding(
    "ESR",
    infection.esr,
    infection.esr === null
      ? "Not available"
      : infection.esr > 30
        ? "Above 30 mm/h"
        : "At or below 30 mm/h"
  );

  addFinding(
    "CRP",
    infection.crp,
    infection.crp === null
      ? "Not available"
      : infection.crp > 10
        ? "Above 10 mg/L"
        : "At or below 10 mg/L"
  );

  addFinding(
    "Synovial neutrophil percentage",
    infection.synovialPMN,
    infection.synovialPMN === null
      ? "Not available"
      : infection.synovialPMN > 80
        ? "Above 80%"
        : "At or below 80%"
  );

  addFinding(
    "Positive frozen section",
    extra.panFrozenSection,
    panIsYes(extra.panFrozenSection)
      ? "Positive histology finding"
      : "No positive histology documented"
  );

  addFinding(
    "Radiographic humeral osteolysis",
    extra.panHumeralOsteolysis,
    panIsYes(extra.panHumeralOsteolysis)
      ? "Osteolysis documented"
      : "No osteolysis documented"
  );

  addFinding(
    "Intraoperative humeral component loosening",
    extra.panHumeralLoosening,
    panIsYes(extra.panHumeralLoosening)
      ? "Loosening documented"
      : "No loosening documented"
  );

  const positiveSamples =
    extra.panPositiveSampleCount === ""
      ? null
      : Number(extra.panPositiveSampleCount);

  const totalSamples =
    extra.panCultureSampleCount === ""
      ? null
      : Number(extra.panCultureSampleCount);

  if (
    positiveSamples !== null &&
    totalSamples !== null &&
    (
      !Number.isFinite(positiveSamples) ||
      !Number.isFinite(totalSamples) ||
      positiveSamples < 0 ||
      totalSamples < 0 ||
      positiveSamples > totalSamples
    )
  ) {
    findings.push({
      label: "Tissue culture sample count",
      value: `${positiveSamples}/${totalSamples}`,
      interpretation: "Invalid sample count. Please verify."
    });
  } else if (positiveSamples !== null) {
    findings.push({
      label: "Positive tissue samples",
      value: positiveSamples,
      interpretation:
        positiveSamples > 0
          ? "At least one positive tissue sample; organism concordance and culture quality require review."
          : "No positive tissue samples reported."
    });
  } else {
    missing.push("Tissue culture sample results");
  }

  if (panIsYes(extra.panAspirateCulture)) {
    findings.push({
      label: "Aspiration culture",
      value: "Positive",
      interpretation:
        "Positive aspiration culture; organism and contamination context require review."
    });
  } else if (
    panIsNo(extra.panAspirateCulture)
  ) {
    findings.push({
      label: "Aspiration culture",
      value: "Negative",
      interpretation:
        "Negative aspiration culture does not exclude shoulder PJI."
    });
  } else {
    missing.push("Aspiration culture");
  }

  let classification;
  let status;

  if (majorCriteria.length > 0) {
    classification = "Major criterion present - PJI strongly supported";
    status = "infected";
  } else if (findings.length === 0) {
    classification = "Insufficient information";
    status = "incomplete";
  } else {
    classification =
      "Shoulder PJI requires integrated clinical assessment";
    status = "review";
  }

  return {
    system: "2025 ICM Shoulder PJI Framework",
    classification,
    status,
    majorCriteria,
    findings,
    missing,
    evidence: findings.filter(item =>
      String(item.interpretation).toLowerCase().includes("positive") ||
      String(item.interpretation).toLowerCase().includes("documented")
    ),
    caveat:
      "This is a descriptive checklist, not a validated weighted score. Do not apply hip/knee ICM 2018 weights to shoulder arthroplasty. Low-virulence organisms, particularly Cutibacterium acnes, require careful microbiological interpretation and appropriate prolonged culture incubation."
  };
}

/* =========================
   14. PJI ROUTER
========================= */

function panAssessPJI(data) {
  if (
    data.joint === "TKA" ||
    data.joint === "THA"
  ) {
    return panAssessICM2018(data);
  }

  if (
    data.joint === "TSA" ||
    data.joint === "RSA"
  ) {
    return panAssessShoulder2025(data);
  }

  return {
    system: "PJI assessment",
    classification: "Joint not selected",
    status: "incomplete",
    majorCriteria: [],
    evidence: [],
    missing: ["Joint selection"],
    caveat: "Select a joint before running assessment."
  };
}

/* =========================
   15. DIAGNOSIS EVIDENCE
========================= */

function panDiagnosisLabel(key) {
  return PAN_DIAGNOSES[key] || key;
}

function panFinding(data, key) {
  return data?.jointFindings?.[key] ?? "";
}

function panFindingAbnormal(value, terms = []) {
  const normalized = panNormalize(value);

  if (panIsUnassessed(value)) return false;

  if (panIsYes(value)) return true;

  return terms.some(term =>
    normalized.includes(panNormalize(term))
  );
}

function panFindingNormal(value, terms = []) {
  const normalized = panNormalize(value);

  if (panIsNo(value)) return true;

  return terms.some(term =>
    normalized === panNormalize(term)
  );
}

function panBuildDifferentialEvidence(data, pji) {
  const results = [];

  const jointDiagnoses = {
    TKA: [
      "infection", "asepticLoosening", "instability",
      "malposition", "polyethyleneWear",
      "periprostheticFracture", "arthrofibrosis",
      "extensorMechanism", "patellofemoral",
      "osteolysis", "neurologic", "referredPain", "other"
    ],
    THA: [
      "infection", "asepticLoosening", "instability",
      "malposition", "polyethyleneWear",
      "periprostheticFracture", "arthrofibrosis",
      "osteolysis", "abductorDeficiency", "iliopsoas",
      "adverseLocalTissueReaction", "neurologic",
      "referredPain", "other"
    ],
    TSA: [
      "infection", "asepticLoosening", "instability",
      "malposition", "periprostheticFracture",
      "arthrofibrosis", "osteolysis", "rotatorCuff",
      "subscapularis", "glenoidFailure",
      "neurologic", "referredPain", "other"
    ],
    RSA: [
      "infection", "asepticLoosening", "instability",
      "malposition", "periprostheticFracture",
      "arthrofibrosis", "osteolysis",
      "deltoidDeficiency", "acromialFracture",
      "glenoidFailure", "neurologic",
      "referredPain", "other"
    ]
  };

  const allowed = jointDiagnoses[data.joint] || [];

  function addDiagnosis(key, supporting = [], opposing = [], limitations = []) {
    if (!allowed.includes(key)) return;

    const support = supporting.filter(Boolean);
    const oppose = opposing.filter(Boolean);
    const limits = limitations.filter(Boolean);

    const evidenceCount = support.length;

    let evidenceStatus = "No specific supporting evidence documented";

    if (evidenceCount >= 2) {
      evidenceStatus = "Multiple supporting findings";
    } else if (evidenceCount === 1) {
      evidenceStatus = "One supporting finding";
    }

    results.push({
      key,
      diagnosis: panDiagnosisLabel(key),
      supporting: support,
      opposing: oppose,
      limitations: limits,
      evidenceCount,
      evidenceStatus,
      priorityScore: evidenceCount * 2
    });
  }

  function abnormal(key, terms) {
    return panFindingAbnormal(panFinding(data, key), terms);
  }

  function normal(key, terms) {
    return panFindingNormal(panFinding(data, key), terms);
  }

  function findingText(key) {
    const value = panFinding(data, key);
    return panIsUnassessed(value) ? "" : `${key}: ${value}`;
  }

  /* INFECTION */

  const infectionSupport = [];
  const infectionOpposing = [];
  const infectionLimitations = [];

  if (pji?.status === "infected") {
    infectionSupport.push(
      "PJI assessment classified the case as infected."
    );
  }

  if (panIsYes(data.clinical?.fever)) {
    infectionSupport.push("Fever reported.");
  }

  if (panIsYes(data.clinical?.woundDrainage)) {
    infectionSupport.push("Wound drainage reported.");
  }

  if (panIsYes(data.clinical?.erythema)) {
    infectionSupport.push("Erythema reported.");
  }

  if (data.infection?.crp !== null &&
      data.infection?.crp > 10) {
    infectionSupport.push("CRP above 10 mg/L.");
  }

  if (data.infection?.esr !== null &&
      data.infection?.esr > 30) {
    infectionSupport.push("ESR above 30 mm/h.");
  }

  if (data.infection?.culture === "positive") {
    infectionSupport.push("Positive culture reported.");
  }

  if (pji?.status === "notinfected") {
    infectionOpposing.push(
      "Preoperative criteria do not meet the applicable infection threshold."
    );
  }

  if (panIsNo(data.clinical?.fever)) {
    infectionOpposing.push("No fever reported.");
  }

  if (panIsNo(data.clinical?.woundDrainage)) {
    infectionOpposing.push("No wound drainage reported.");
  }

  if (
    pji?.status === "incomplete" ||
    pji?.status === "inconclusive" ||
    pji?.status === "review"
  ) {
    infectionLimitations.push(
      "Infection assessment remains incomplete or requires clinical review."
    );
  }

  if (data.joint === "TSA" || data.joint === "RSA") {
    infectionLimitations.push(
      "Shoulder PJI may present subtly; low-virulence organisms require careful microbiological interpretation."
    );
  }

  infectionLimitations.push(
    "Absence of fever or wound drainage does not exclude PJI."
  );

  addDiagnosis(
    "infection",
    infectionSupport,
    infectionOpposing,
    infectionLimitations
  );

  /* ASEPTIC LOOSENING */

  const looseningSupport = [];
  const looseningOpposing = [];

  const componentKeys = {
    TSA: ["shoulderGlenoid"],
    RSA: ["rsaHumeral", "shoulderGlenoid"]
  };

  (componentKeys[data.joint] || []).forEach(key => {
    const value = panFinding(data, key);

    if (abnormal(key, ["migration", "suspected loosening", "loosening"])) {
      looseningSupport.push(findingText(key));
    } else if (abnormal(key, ["apparently stable"])) {
      looseningOpposing.push(`${key}: apparently stable.`);
    }
  });

  addDiagnosis(
    "asepticLoosening",
    looseningSupport,
    looseningOpposing,
    [
      "Correlate serial radiographs, component migration, fixation and infection assessment.",
      "Imaging availability alone is not evidence of loosening.",
      "Do not label loosening as aseptic until infection has been appropriately assessed."
    ]
  );

  /* INSTABILITY */

  const instabilityKeys = {
    TKA: ["kneeInstability"],
    THA: ["hipInstability"],
    TSA: ["shoulderInstability"],
    RSA: ["rsaInstability"]
  };

  const instabilitySupport = [];
  const instabilityOpposing = [];

  (instabilityKeys[data.joint] || []).forEach(key => {
    if (abnormal(key, [
      "yes", "occasional", "anterior instability",
      "posterior instability", "recurrent dislocation",
      "subluxation symptoms", "during walking",
      "during stair descent", "history of dislocation"
    ])) {
      instabilitySupport.push(findingText(key));
    } else if (normal(key, ["stable"])) {
      instabilityOpposing.push(`${key}: no instability documented.`);
    }
  });

  addDiagnosis(
    "instability",
    instabilitySupport,
    instabilityOpposing,
    [
      "Correlate symptoms with examination, implant design, component position and soft-tissue competence."
    ]
  );

  /* COMPONENT MALPOSITION */

  addDiagnosis(
    "malposition",
    [],
    [],
    [
      "Component malposition has not been established by the mere availability of CT or radiographs.",
      "Assess component orientation using appropriate joint-specific imaging and reference axes."
    ]
  );

  /* POLYETHYLENE WEAR */

  addDiagnosis(
    "polyethyleneWear",
    [],
    [],
    [
      "Assess eccentric polyethylene wear, osteolysis, particle disease and component integrity.",
      "No specific wear finding is currently documented."
    ]
  );

  /* PERIPROSTHETIC FRACTURE */

  const fractureSupport = [];
  const fractureText = [
    data.imaging?.notes || "",
    data.imaging?.other || ""
  ].join(" ").toLowerCase();

  if (
    fractureText.includes("fracture") ||
    fractureText.includes("شکستگی")
  ) {
    fractureSupport.push(
      "Fracture-related terminology appears in the documented imaging notes; verify the actual imaging."
    );
  }

  if (data.joint === "RSA" &&
      abnormal("rsaAcromion", [
        "suspected fracture", "confirmed fracture"
      ])) {
    fractureSupport.push(findingText("rsaAcromion"));
  }

  addDiagnosis(
    "periprostheticFracture",
    fractureSupport,
    [],
    [
      "Confirm fracture presence and characterize location, displacement, implant stability and bone stock.",
      "Availability of imaging alone does not establish fracture."
    ]
  );

  /* ARTHROFIBROSIS / STIFFNESS */

  const romKeys = {
    TKA: ["kneeROM"],
    THA: [],
    TSA: ["shoulderROM"],
    RSA: ["rsaROM"]
  };

  const stiffnessSupport = [];

  (romKeys[data.joint] || []).forEach(key => {
    if (abnormal(key, [
      "restricted", "contracture", "severely restricted"
    ])) {
      stiffnessSupport.push(findingText(key));
    }
  });

  addDiagnosis(
    "arthrofibrosis",
    stiffnessSupport,
    [],
    [
      "Restricted motion is not synonymous with arthrofibrosis.",
      "Exclude infection, mechanical obstruction, component malposition and pain inhibition."
    ]
  );

  /* TKA-SPECIFIC */

  if (data.joint === "TKA") {
    addDiagnosis(
      "extensorMechanism",
      abnormal("kneeExtensor", [
        "extensor lag", "disrupted", "unable"
      ]) ? [findingText("kneeExtensor")] : [],
      [],
      ["Assess extensor mechanism continuity and functional integrity."]
    );

    addDiagnosis(
      "patellofemoral",
      abnormal("kneePatella", [
        "maltracking", "subluxation", "dislocation"
      ]) ? [findingText("kneePatella")] : [],
      [],
      ["Correlate with axial imaging and dynamic patellar tracking."]
    );
  }

  /* THA-SPECIFIC */

  if (data.joint === "THA") {
    addDiagnosis(
      "abductorDeficiency",
      abnormal("hipAbductor", [
        "weakness", "trendelenburg", "tear"
      ]) ? [findingText("hipAbductor")] : [],
      [],
      ["Assess abductor mechanism and superior gluteal nerve function."]
    );

    addDiagnosis(
      "iliopsoas",
      abnormal("hipIliopsoas", [
        "pain", "impingement"
      ]) ? [findingText("hipIliopsoas")] : [],
      [],
      ["Evaluate cup prominence and reproduce symptoms with resisted hip flexion."]
    );
  }

  /* TSA-SPECIFIC */

  if (data.joint === "TSA") {
    addDiagnosis(
      "rotatorCuff",
      abnormal("shoulderCuff", [
        "weakness", "suspected tear", "confirmed tear"
      ]) ? [findingText("shoulderCuff")] : [],
      [],
      ["Assess cuff integrity and functional relevance."]
    );

    addDiagnosis(
      "subscapularis",
      abnormal("shoulderSubscap", [
        "weakness", "insufficiency", "failure"
      ]) ? [findingText("shoulderSubscap")] : [],
      [],
      ["Assess subscapularis integrity and anterior stability."]
    );

    addDiagnosis(
      "glenoidFailure",
      abnormal("shoulderGlenoid", [
        "loosening", "migration", "osteolysis"
      ]) ? [findingText("shoulderGlenoid")] : [],
      [],
      ["Assess glenoid fixation, bone stock and component version."]
    );
  }

  /* RSA-SPECIFIC */

  if (data.joint === "RSA") {
    addDiagnosis(
      "deltoidDeficiency",
      abnormal("rsaDeltoid", [
        "weakness", "dysfunction"
      ]) ? [findingText("rsaDeltoid")] : [],
      [],
      ["Assess deltoid function and axillary nerve integrity."]
    );

    addDiagnosis(
      "acromialFracture",
      abnormal("rsaAcromion", [
        "tenderness", "suspected fracture", "confirmed fracture"
      ]) ? [findingText("rsaAcromion")] : [],
      [],
      ["Consider CT when clinical suspicion persists despite inconclusive radiographs."]
    );

    addDiagnosis(
      "glenoidFailure",
      abnormal("shoulderGlenoid", [
        "loosening", "migration", "osteolysis"
      ]) ? [findingText("shoulderGlenoid")] : [],
      [],
      ["Assess glenoid fixation, bone stock and component integrity."]
    );
  }

  /* OTHER CAUSES */

  addDiagnosis(
    "osteolysis",
    [],
    [],
    ["Review serial radiographs and CT when indicated."]
  );

  addDiagnosis(
    "adverseLocalTissueReaction",
    [],
    [],
    [
      "Consider implant material, wear mechanism, metal ion assessment and cross-sectional imaging when clinically indicated."
    ]
  );

  addDiagnosis(
    "neurologic",
    [],
    [],
    [
      "Perform focused neurologic examination and consider peripheral nerve or spinal pathology."
    ]
  );

  addDiagnosis(
    "referredPain",
    [],
    [],
    [
      "Evaluate adjacent joints, spine and extra-articular sources."
    ]
  );

  addDiagnosis(
    "other",
    [],
    [],
    ["Document and investigate other clinically relevant causes."]
  );

  /* RANKING
     This is an evidence-ordering aid, not a validated
     diagnostic probability or clinical score.
  */

  results.sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) {
      return b.priorityScore - a.priorityScore;
    }
    return a.diagnosis.localeCompare(b.diagnosis);
  });

  results.forEach((item, index) => {
    item.rank = index + 1;
  });

  return results;
}


  function addDiagnosis(
    key,
    supporting = [],
    opposing = [],
    limitations = []
  ) {
    if (!jointDiagnoses[data.joint]?.includes(key)) return;

    results.push({
      key,
      diagnosis: panDiagnosisLabel(key),
      supporting,
      opposing,
      limitations
    });
  }



  
  /* Infection */

  const infectionSupport = [];
  const infectionOpposing = [];
  const infectionLimitations = [];

  if (
    pji.status === "infected"
  ) {
    infectionSupport.push(
      "PJI assessment identified a major criterion or positive scoring classification."
    );
  }

  if (
    panIsYes(data.clinical.fever)
  ) {
    infectionSupport.push("Fever reported.");
  }

  if (
    panIsYes(data.clinical.woundDrainage)
  ) {
    infectionSupport.push("Wound drainage reported.");
  }

  if (
    data.infection.crp !== null &&
    data.infection.crp > 10
  ) {
    infectionSupport.push("Elevated CRP.");
  }

  if (
    data.infection.esr !== null &&
    data.infection.esr > 30
  ) {
    infectionSupport.push("Elevated ESR.");
  }

  if (
    data.infection.culture === "positive"
  ) {
    infectionSupport.push("Positive culture reported.");
  }

  if (
    pji.status === "notinfected"
  ) {
    infectionOpposing.push(
      "Current assessed criteria do not meet the applicable scoring threshold."
    );
  }

  if (
    panIsNo(data.clinical.fever)
  ) {
    infectionOpposing.push("No fever reported.");
  }

  if (
    panIsNo(data.clinical.woundDrainage)
  ) {
    infectionOpposing.push("No wound drainage reported.");
  }

  if (
    pji.status === "incomplete"
  ) {
    infectionLimitations.push(
      "PJI assessment is incomplete; unassessed findings must not be interpreted as negative."
    );
  }

  if (
    data.joint === "TSA" ||
    data.joint === "RSA"
  ) {
    infectionLimitations.push(
      "Shoulder PJI may present with subtle symptoms and low-virulence organisms."
    );
  }

  addDiagnosis(
    "infection",
    infectionSupport,
    infectionOpposing,
    infectionLimitations
  );

  /* Aseptic loosening */

  const looseningSupport = [];
  const looseningOpposing = [];

  if (
    ["migration", "suspectedloosening", "loosening"]
      .includes(
        panNormalize(
          panFinding(data, "rsaHumeral") ||
          panFinding(data, "shoulderGlenoid")
        )
      )
  ) {
    looseningSupport.push(
      "Component migration or loosening reported."
    );
  }

  const xrayFinding = panNormalize(data.imaging.xray);

if (
  [
    "radiolucentlines",
    "migration/subsidence",
    "osteolysis"
  ].includes(xrayFinding)
) {
  looseningSupport.push(
    "Radiographic finding potentially consistent with component loosening or related osteolysis."
  );
}

if (
  xrayFinding === "normal/unchanged"
) {
  looseningOpposing.push(
    "No interval radiographic abnormality reported on the available plain radiographs."
  );
}

if (
  !xrayFinding ||
  xrayFinding === "notavailable"
) {
  looseningOpposing.length = looseningOpposing.length;
}

  addDiagnosis(
    "asepticLoosening",
    looseningSupport,
    looseningOpposing,
    [
      "Aseptic loosening requires correlation with infection evaluation and serial imaging."
    ]
  );

  /* Instability */

  const instabilitySupport = [];

  [
    "kneeInstability",
    "hipInstability",
    "shoulderInstability",
    "rsaInstability"
  ].forEach(key => {
    const value = panFinding(data, key);

    if (
      panFindingAbnormal(
        value,
        ["yes", "occasional", "anterior instability",
         "posterior instability", "recurrent dislocation",
         "subluxation symptoms"]
      )
    ) {
      instabilitySupport.push(
        `${key}: ${value}`
      );
    }
  });

  addDiagnosis(
    "instability",
    instabilitySupport,
    [],
    [
      "Clinical examination and dynamic assessment may be required."
    ]
  );

  /* Component malposition */

  addDiagnosis(
    "malposition",
    data.imaging.ct
      ? ["CT imaging is available for component orientation assessment."]
      : [],
    [],
    [
      "Component position should be evaluated using appropriate imaging and joint-specific reference axes."
    ]
  );

  /* Polyethylene wear */

  addDiagnosis(
    "polyethyleneWear",
    [],
    [],
    [
      "Assess eccentric wear, osteolysis, particle disease and component integrity."
    ]
  );

  /* Periprosthetic fracture */

  addDiagnosis(
    "periprostheticFracture",
    data.imaging.xray || data.imaging.ct
      ? ["Imaging is available for fracture assessment."]
      : [],
    [],
    [
      "Fracture location, implant stability and bone stock must be characterized."
    ]
  );

  /* Arthrofibrosis */

  const stiffnessSupport = [];

  [
    "kneeROM",
    "hipLegLength",
    "shoulderROM",
    "rsaROM"
  ].forEach(key => {
    const value = panFinding(data, key);

    if (
      panFindingAbnormal(
        value,
        [
          "restricted",
          "contracture",
          "severely restricted"
        ]
      )
    ) {
      stiffnessSupport.push(`${key}: ${value}`);
    }
  });

  addDiagnosis(
    "arthrofibrosis",
    stiffnessSupport,
    [],
    [
      "Exclude mechanical obstruction, infection and component malposition before attributing stiffness to arthrofibrosis."
    ]
  );

  /* Joint-specific diagnoses */

  addDiagnosis(
    "extensorMechanism",
    panFindingAbnormal(
      panFinding(data, "kneeExtensor"),
      ["extensor lag", "disrupted", "unable"]
    )
      ? ["Abnormal extensor mechanism finding reported."]
      : [],
    [],
    ["Assess tendon continuity and functional integrity."]
  );

  addDiagnosis(
    "patellofemoral",
    panFindingAbnormal(
      panFinding(data, "kneePatella"),
      ["maltracking", "subluxation", "dislocation"]
    )
      ? ["Abnormal patellar tracking reported."]
      : [],
    [],
    ["Correlate with axial imaging and dynamic tracking."]
  );

  addDiagnosis(
    "abductorDeficiency",
    panFindingAbnormal(
      panFinding(data, "hipAbductor"),
      ["weakness", "trendelenburg", "tear"]
    )
      ? ["Abductor dysfunction reported."]
      : [],
    [],
    ["Assess abductor mechanism and superior gluteal nerve function."]
  );

  addDiagnosis(
    "iliopsoas",
    panFindingAbnormal(
      panFinding(data, "hipIliopsoas"),
      ["pain", "impingement"]
    )
      ? ["Iliopsoas-related symptoms reported."]
      : [],
    [],
    ["Evaluate cup prominence and symptom reproduction."]
  );

  addDiagnosis(
    "rotatorCuff",
    panFindingAbnormal(
      panFinding(data, "shoulderCuff"),
      ["weakness", "suspected tear", "confirmed tear"]
    )
      ? ["Rotator cuff dysfunction reported."]
      : [],
    [],
    ["Assess cuff integrity and functional relevance."]
  );

  addDiagnosis(
    "subscapularis",
    panFindingAbnormal(
      panFinding(data, "shoulderSubscap"),
      ["weakness", "insufficiency", "failure"]
    )
      ? ["Subscapularis dysfunction reported."]
      : [],
    [],
    ["Assess tendon integrity and anterior stability."]
  );

  addDiagnosis(
    "glenoidFailure",
    panFindingAbnormal(
      panFinding(data, "shoulderGlenoid"),
      ["loosening", "migration", "osteolysis"]
    )
      ? ["Glenoid component abnormality reported."]
      : [],
    [],
    ["Assess component fixation, bone stock and version."]
  );

  addDiagnosis(
    "deltoidDeficiency",
    panFindingAbnormal(
      panFinding(data, "rsaDeltoid"),
      ["weakness", "dysfunction"]
    )
      ? ["Deltoid dysfunction reported."]
      : [],
    [],
    ["Assess axillary nerve and deltoid function."]
  );

  addDiagnosis(
    "acromialFracture",
    panFindingAbnormal(
      panFinding(data, "rsaAcromion"),
      ["tenderness", "suspected fracture", "confirmed fracture"]
    )
      ? ["Acromial or scapular spine abnormality reported."]
      : [],
    [],
    ["CT may be useful when radiographs are inconclusive."]
  );

  addDiagnosis(
    "osteolysis",
    [],
    [],
    [
      "Review serial radiographs and CT when indicated."
    ]
  );

  addDiagnosis(
    "adverseLocalTissueReaction",
    [],
    [],
    [
      "Consider implant material, wear mechanism, metal ion assessment and cross-sectional imaging when clinically indicated."
    ]
  );

  addDiagnosis(
    "neurologic",
    [],
    [],
    [
      "Perform focused neurologic examination and consider peripheral nerve or spinal pathology."
    ]
  );

  addDiagnosis(
    "referredPain",
    [],
    [],
    [
      "Evaluate adjacent joints, spine and extra-articular sources."
    ]
  );

  addDiagnosis(
    "other",
    [],
    [],
    [
      "Document and investigate other clinically relevant causes."
    ]
  );

  return results;
}

/* =========================
   END OF PART 3
========================= */
/* =========================================================
   PART 4 - CLINICAL SYNTHESIS & DECISION SUPPORT
========================================================= */

/* =========================
   16. DIAGNOSTIC GAPS
========================= */

function panBuildDiagnosticGaps(data, pji, quality) {
  const gaps = [];

  if (quality && quality.missing) {
    quality.missing.forEach(item => {
      gaps.push({
        category: "Patient / clinical data",
        item,
        importance: "Data completeness"
      });
    });
  }

  if (pji && pji.missing) {
    pji.missing.forEach(item => {
      gaps.push({
        category: "PJI assessment",
        item,
        importance: "Infection assessment"
      });
    });
  }

  if (
    data.infection.aspiration === "yes" &&
    data.infection.synovialWBC === null
  ) {
    gaps.push({
      category: "Infection",
      item: "Synovial WBC count",
      importance: "Important"
    });
  }

  if (
    data.infection.aspiration === "yes" &&
    data.infection.synovialPMN === null
  ) {
    gaps.push({
      category: "Infection",
      item: "Synovial PMN percentage",
      importance: "Important"
    });
  }

  if (
    data.infection.culture === "positive" &&
    !data.infection.cultureOrganism
  ) {
    gaps.push({
      category: "Microbiology",
      item: "Identification of cultured organism",
      importance: "Important"
    });
  }

  if (
    !data.imaging.xray
  ) {
    gaps.push({
      category: "Imaging",
      item: "Radiographic assessment not documented",
      importance: "Important"
    });
  }

  if (
    (data.joint === "TSA" || data.joint === "RSA") &&
    data.infection.culture === "positive" &&
    !data.infection.cultureOrganism
  ) {
    gaps.push({
      category: "Shoulder microbiology",
      item: "Organism identification and clinical significance",
      importance: "High"
    });
  }

  return gaps;
}

/* =========================
   17. NEXT BEST STEPS
========================= */

function panBuildNextSteps(data, pji, gaps) {
  const steps = [];

  function addStep(priority, action, rationale) {
    steps.push({
      priority,
      action,
      rationale
    });
  }

  if (
    pji.status === "infected"
  ) {
    addStep(
      "High",
      "Complete infection work-up and multidisciplinary PJI planning.",
      "Current criteria indicate substantial evidence supporting infection."
    );
  }

  if (
    pji.status === "incomplete"
  ) {
    addStep(
      "High",
      "Complete missing PJI criteria before assigning a definitive infection classification.",
      "Unassessed findings cannot be considered negative."
    );
  }

  if (
    data.infection.culture === "positive" &&
    data.infection.cultureOrganism
  ) {
    addStep(
      "High",
      "Review organism identity, susceptibility and culture concordance.",
      "Microbiological interpretation is essential for treatment planning."
    );
  }

  if (
    data.infection.aspiration === "yes" &&
    (
      data.infection.synovialWBC === null ||
      data.infection.synovialPMN === null
    )
  ) {
    addStep(
      "High",
      "Review aspiration results and obtain missing synovial parameters when clinically appropriate.",
      "Cell count and differential contribute to PJI assessment."
    );
  }

  if (
    data.joint === "TSA" ||
    data.joint === "RSA"
  ) {
    addStep(
      "Medium",
      "Consider shoulder-specific microbiological sampling strategy when infection remains suspected.",
      "Low-virulence organisms, including Cutibacterium acnes, may require multiple tissue samples and prolonged incubation."
    );
  }

  if (
    !data.imaging.xray
  ) {
    addStep(
      "Medium",
      "Obtain or review appropriate orthogonal radiographs.",
      "Evaluate component position, fixation, migration, osteolysis and periprosthetic bone."
    );
  }

  if (
    data.imaging.xray &&
    !data.imaging.ct
  ) {
    addStep(
      "Conditional",
      "Consider CT when radiographs do not adequately define component position, bone loss or suspected fracture.",
      "CT should answer a specific unresolved structural question."
    );
  }

  if (
    data.joint === "TKA" &&
    panIsYes(panFinding(data, "kneeInstability"))
  ) {
    addStep(
      "Medium",
      "Perform focused coronal and sagittal stability assessment.",
      "Clinical instability should be correlated with implant design and component position."
    );
  }

  if (
    data.joint === "THA" &&
    panIsYes(panFinding(data, "hipInstability"))
  ) {
    addStep(
      "Medium",
      "Assess instability mechanism, component orientation and soft-tissue competence.",
      "Treatment depends on the underlying mechanical cause."
    );
  }

  if (
    data.joint === "TSA" &&
    panFindingAbnormal(
      panFinding(data, "shoulderCuff"),
      ["weakness", "suspected tear", "confirmed tear"]
    )
  ) {
    addStep(
      "Medium",
      "Evaluate rotator cuff integrity and its functional contribution.",
      "Cuff dysfunction can compromise anatomic shoulder arthroplasty."
    );
  }

  if (
    data.joint === "RSA" &&
    panFindingAbnormal(
      panFinding(data, "rsaDeltoid"),
      ["weakness", "dysfunction"]
    )
  ) {
    addStep(
      "High",
      "Evaluate deltoid function and axillary nerve integrity.",
      "Deltoid dysfunction may substantially affect reverse shoulder arthroplasty function."
    );
  }

  if (steps.length === 0) {
    addStep(
      "Routine",
      "Correlate history, examination, laboratory findings and imaging before selecting further investigations.",
      "No specific next step can be prioritized from the currently documented information."
    );
  }

  return steps;
}

/* =========================
   18. TREATMENT FRAMEWORK
========================= */

function panBuildTreatmentFramework(data, pji, differential) {
  const selected = data.selectedDiagnoses || [];
  const options = [];

  function addOption(
    category,
    option,
    indication,
    cautions
  ) {
    options.push({
      category,
      option,
      indication,
      cautions
    });
  }

  addOption(
    "Nonoperative",
    "Observation and structured reassessment",
    "Selected patients with mild symptoms, no urgent complication and no clearly progressive structural failure.",
    [
      "Requires a defined follow-up plan.",
      "Do not use observation to delay urgent investigation of suspected infection or fracture."
    ]
  );

  addOption(
    "Nonoperative",
    "Targeted rehabilitation",
    "When functional impairment is related to weakness, stiffness or correctable movement deficits.",
    [
      "Rehabilitation should be diagnosis-specific.",
      "Avoid aggressive loading when fracture, instability or component failure is suspected."
    ]
  );

  addOption(
    "Nonoperative",
    "Analgesic and symptom management",
    "For symptom control while diagnostic assessment continues or when surgery is not indicated.",
    [
      "Consider individual contraindications and medication risks.",
      "Symptom improvement does not establish the underlying diagnosis."
    ]
  );

  if (selected.includes("infection")) {
    addOption(
      "Infection-directed",
      "Infection confirmation and organism-directed planning",
      "When PJI is suspected or supported by diagnostic criteria.",
      [
        "Treatment depends on organism, chronicity, implant stability, host factors and soft-tissue condition.",
        "Do not select antibiotics or revision strategy from this navigator alone."
      ]
    );

    addOption(
      "Surgical",
      "PJI surgical strategy assessment",
      "After integrated infection diagnosis and multidisciplinary planning.",
      [
        "Consider DAIR, one-stage exchange, two-stage exchange or other strategies only in the appropriate clinical context.",
        "The choice requires individualized assessment."
      ]
    );
  }

  if (
    selected.includes("asepticLoosening") ||
    selected.includes("osteolysis")
  ) {
    addOption(
      "Surgical",
      "Revision arthroplasty assessment",
      "When symptomatic loosening or progressive osteolysis is confirmed and correlates with the clinical presentation.",
      [
        "Exclude infection before labeling loosening as aseptic.",
        "Assess bone stock, implant fixation and reconstructive options."
      ]
    );
  }

  if (selected.includes("instability")) {
    addOption(
      "Nonoperative / Surgical",
      "Instability-specific treatment",
      "Based on the mechanism, frequency, component position and soft-tissue competence.",
      [
        "Bracing or rehabilitation may be appropriate in selected cases.",
        "Surgery should address the identified cause rather than instability symptoms alone."
      ]
    );
  }

  if (
    selected.includes("malposition") ||
    selected.includes("glenoidFailure")
  ) {
    addOption(
      "Surgical",
      "Component position and reconstruction assessment",
      "When clinically relevant component malposition or failure is demonstrated.",
      [
        "Use appropriate imaging and evaluate bone stock.",
        "Avoid revision based on imaging abnormalities without clinical correlation."
      ]
    );
  }

  if (selected.includes("periprostheticFracture")) {
    addOption(
      "Urgent / Surgical",
      "Periprosthetic fracture pathway",
      "When fracture is confirmed or strongly suspected.",
      [
        "Assess fracture pattern, implant stability, bone quality and soft tissues.",
        "Urgency depends on fracture displacement and clinical condition."
      ]
    );
  }

  if (
    selected.includes("arthrofibrosis") ||
    selected.includes("patellofemoral")
  ) {
    addOption(
      "Nonoperative / Surgical",
      "Stiffness or patellofemoral-specific management",
      "After excluding infection, component malposition and mechanical obstruction.",
      [
        "Treatment must be matched to the identified pathology.",
        "Revision is not justified by pain or stiffness alone."
      ]
    );
  }

  if (
    selected.includes("rotatorCuff") ||
    selected.includes("subscapularis") ||
    selected.includes("deltoidDeficiency") ||
    selected.includes("acromialFracture")
  ) {
    addOption(
      "Shoulder-specific",
      "Shoulder soft-tissue or deltoid pathway",
      "When examination and imaging confirm a relevant tendon, deltoid or acromial problem.",
      [
        "Assess implant type, soft-tissue competence, bone stock and neurologic status.",
        "Treatment options differ substantially between TSA and RSA."
      ]
    );
  }

  if (options.length === 3) {
    addOption(
      "Further assessment",
      "Cause-directed diagnostic reassessment",
      "When the current differential does not identify a concordant structural or infectious cause.",
      [
        "Avoid automatic revision recommendations for unexplained pain.",
        "Review extra-articular and referred sources."
      ]
    );
  }

  return options;
}

/* =========================
   19. CLINICAL SYNTHESIS
========================= */

function panBuildAnalysis(data) {
  const pji = panAssessPJI(data);

  const quality = panCheckDataQuality(data);

  const differential = panBuildDifferentialEvidence(
    data,
    pji
  );

  const gaps = panBuildDiagnosticGaps(
    data,
    pji,
    quality
  );

  const nextSteps = panBuildNextSteps(
    data,
    pji,
    gaps
  );

  const treatment = panBuildTreatmentFramework(
    data,
    pji,
    differential
  );

  const warnings = [];

  if (
    pji.status === "infected"
  ) {
    warnings.push(
      "Infection criteria are positive. Confirm the diagnosis and treatment plan using the complete clinical context."
    );
  }

  if (
    pji.status === "incomplete"
  ) {
    warnings.push(
      "PJI assessment is incomplete. Do not interpret missing criteria as negative."
    );
  }

  if (
    data.selectedDiagnoses.length === 0
  ) {
    warnings.push(
      "No differential diagnosis has been selected for review."
    );
  }

  if (
    data.pain.severity !== null &&
    data.pain.severity >= 8
  ) {
    warnings.push(
      "Severe pain is reported. Evaluate urgently when associated with systemic illness, acute functional loss, fracture or other red flags."
    );
  }

  warnings.push(
    "This navigator is a clinical decision-support aid, not an autonomous diagnostic system."
  );

  return {
    version: PAN_VERSION,
    date: new Date().toISOString(),
    joint: data.joint,
    data,
    pji,
    quality,
    differential,
    gaps,
    nextSteps,
    treatment,
    warnings
  };
}

/* =========================
   20. RUN ASSESSMENT
========================= */

function panRunAssessment() {
  if (!PAN_STATE.selectedJoint) {
    alert("Please select a joint before assessment.");
    return;
  }

  const data = panCollectBaseData();

  data.pjiExtra = panCollectPJIExtraData();

  const analysis = panBuildAnalysis(data);

  PAN_STATE.assessment = analysis;
  PAN_STATE.report = null;

  if (typeof panRenderResults === "function") {
    panRenderResults(analysis);
  }

  panShow("resultsPanel");
  panHide("finalReport");

  const results = pan$("resultsPanel");

  if (results) {
    results.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  return analysis;
}

/* =========================
   END OF PART 4
========================= */
/* =========================================================
   PART 5 - RESULTS, REPORTS, VOICE & INITIALIZATION
========================================================= */

/* =========================
   21. STATUS AND HTML HELPERS
========================= */

function panStatusClass(status) {
  const value = panNormalize(status);

  if (
    value === "infected" ||
    value === "warning"
  ) {
    return "pan-status-warning";
  }

  if (
    value === "notinfected" ||
    value === "normal"
  ) {
    return "pan-status-neutral";
  }

  return "pan-status-review";
}

function panListHTML(items, emptyText = "None documented") {
  const list = panSafeArray(items);

  if (list.length === 0) {
    return `<p>${panEscape(emptyText)}</p>`;
  }

  return `
    <ul>
      ${list.map(item => {
        const value = typeof item === "string"
          ? item
          : item.label || item.item || item.action || "";

        return `<li>${panEscape(value)}</li>`;
      }).join("")}
    </ul>
  `;
}

function panInjectResultsStyles() {
  if (pan$("panDynamicStyles")) return;

  const style = document.createElement("style");
  style.id = "panDynamicStyles";

  style.textContent = `
    .pan-result-card {
      background: var(--card-bg, #fff);
      border: 1px solid #d5dce3;
      border-radius: 10px;
      padding: 14px;
      margin: 12px 0;
    }

    .pan-result-card h3 {
      margin-top: 0;
    }

    .pan-status-warning {
      border-left: 5px solid #c0392b;
      padding: 8px 12px;
      background: #fff0ef;
    }

    .pan-status-neutral {
      border-left: 5px solid #23865b;
      padding: 8px 12px;
      background: #eef8f1;
    }

    .pan-status-review {
      border-left: 5px solid #c28a24;
      padding: 8px 12px;
      background: #fff8e9;
    }

    .pan-small-note {
      font-size: 0.9em;
      color: #666;
    }

    .pan-result-card table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 8px;
    }

    .pan-result-card th,
    .pan-result-card td {
      border: 1px solid #ddd;
      padding: 7px;
      text-align: left;
      vertical-align: top;
    }

    .pan-report-section {
      margin: 18px 0;
      page-break-inside: avoid;
    }

    .pan-report-section h3 {
      border-bottom: 1px solid #bbb;
      padding-bottom: 5px;
    }

    .pan-report-header {
      text-align: center;
      border-bottom: 2px solid #444;
      padding-bottom: 12px;
      margin-bottom: 20px;
    }

    .pan-report-footer {
      margin-top: 25px;
      padding-top: 10px;
      border-top: 1px solid #bbb;
      font-size: 0.85em;
    }

    @media print {
      body * {
        visibility: hidden !important;
      }

      #finalReport,
      #finalReport * {
        visibility: visible !important;
      }

      #finalReport {
        display: block !important;
        position: absolute;
        left: 0;
        top: 0;
        width: 100%;
        background: white !important;
        color: black !important;
        padding: 15px;
      }

      #finalReport button {
        display: none !important;
      }

      .pan-report-section {
        page-break-inside: avoid;
      }
    }
  `;

  document.head.appendChild(style);
}

/* =========================
   22. PJI RESULT RENDERING
========================= */

function panRenderPJIResult(pji) {
  const items = [];

  items.push(`
    <div class="pan-result-card">
      <h3>PJI Assessment</h3>

      <p><strong>Framework:</strong>
        ${panEscape(pji.system)}
      </p>

      <div class="${panStatusClass(pji.status)}">
        <strong>${panEscape(pji.classification)}</strong>
      </div>
    </div>
  `);

  if (pji.preoperativeScore !== null &&
      pji.preoperativeScore !== undefined) {
    items.push(`
      <div class="pan-result-card">
        <strong>Preoperative score:</strong>
        ${panEscape(pji.preoperativeScore)}
      </div>
    `);
  }

  if (pji.intraoperativeScore !== undefined) {
    items.push(`
      <div class="pan-result-card">
        <strong>Intraoperative score:</strong>
        ${panEscape(pji.intraoperativeScore)}
      </div>
    `);
  }

  if (pji.finalScore !== null &&
      pji.finalScore !== undefined) {
    items.push(`
      <div class="pan-result-card">
        <strong>Combined score:</strong>
        ${panEscape(pji.finalScore)}
      </div>
    `);
  }

  if (pji.majorCriteria?.length) {
    items.push(`
      <div class="pan-result-card">
        <h3>Major criteria</h3>
        ${panListHTML(pji.majorCriteria)}
      </div>
    `);
  }

  if (pji.preItems?.length) {
    items.push(`
      <div class="pan-result-card">
        <h3>Preoperative criteria</h3>
        ${panRenderScoreTable(pji.preItems)}
      </div>
    `);
  }

  if (pji.intraItems?.length) {
    items.push(`
      <div class="pan-result-card">
        <h3>Intraoperative criteria</h3>
        ${panRenderScoreTable(pji.intraItems)}
      </div>
    `);
  }

  if (pji.findings?.length) {
    items.push(`
      <div class="pan-result-card">
        <h3>Shoulder PJI findings</h3>
        ${panRenderFindingTable(pji.findings)}
      </div>
    `);
  }

  if (pji.missing?.length) {
    items.push(`
      <div class="pan-result-card">
        <h3>Missing / unassessed information</h3>
        ${panListHTML(pji.missing)}
      </div>
    `);
  }

  items.push(`
    <div class="pan-result-card">
      <h3>Interpretation caveat</h3>
      <p>${panEscape(pji.caveat || "")}</p>
    </div>
  `);

  return items.join("");
}

function panRenderScoreTable(items) {
  return `
    <table>
      <thead>
        <tr>
          <th>Criterion</th>
          <th>Value</th>
          <th>Points</th>
          <th>Assessed</th>
        </tr>
      </thead>
      <tbody>
        ${items.map(item => `
          <tr>
            <td>${panEscape(item.label)}</td>
            <td>${panEscape(item.value ?? "Not assessed")}</td>
            <td>${panEscape(item.points)}</td>
            <td>${item.assessed ? "Yes" : "No"}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function panRenderFindingTable(items) {
  return `
    <table>
      <thead>
        <tr>
          <th>Finding</th>
          <th>Value</th>
          <th>Interpretation</th>
        </tr>
      </thead>
      <tbody>
        ${items.map(item => `
          <tr>
            <td>${panEscape(item.label)}</td>
            <td>${panEscape(item.value ?? "")}</td>
            <td>${panEscape(item.interpretation ?? "")}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

/* =========================
   23. DIFFERENTIAL RESULTS
========================= */

function panRenderDifferentialResult(differential) {
  if (!differential.length) {
    return `
      <div class="pan-result-card">
        <h3>Differential diagnosis</h3>
        <p>No diagnoses selected for review.</p>
      </div>
    `;
  }

  return `
    <div class="pan-result-card">
      <h3>Differential diagnosis and evidence</h3>

      ${differential.map(item => `
        <section class="pan-report-section">
          <h4>${panEscape(item.diagnosis)}</h4>

          <strong>Supporting evidence</strong>
          ${panListHTML(item.supporting)}

          <strong>Opposing evidence</strong>
          ${panListHTML(item.opposing)}

          <strong>Limitations / further considerations</strong>
          ${panListHTML(item.limitations)}
        </section>
      `).join("")}
    </div>
  `;
}

/* =========================
   24. QUALITY AND NEXT STEPS
========================= */

function panRenderQualityResult(quality, gaps) {
  return `
    <div class="pan-result-card">
      <h3>Data completeness</h3>

      <p>
        ${quality.complete
          ? "Required data fields are documented."
          : "Some required data fields remain incomplete."}
      </p>

      <strong>Missing information</strong>
      ${panListHTML(quality.missing)}

      <strong>Warnings</strong>
      ${panListHTML(quality.warnings)}

      <strong>Diagnostic gaps</strong>
      ${panListHTML(
        gaps.map(item =>
          `${item.category}: ${item.item}`
        )
      )}
    </div>
  `;
}

function panRenderNextSteps(steps) {
  return `
    <div class="pan-result-card">
      <h3>Suggested next steps</h3>

      ${steps.map(step => `
        <section class="pan-report-section">
          <strong>
            ${panEscape(step.priority)} priority
          </strong>

          <p>${panEscape(step.action)}</p>

          <p class="pan-small-note">
            ${panEscape(step.rationale)}
          </p>
        </section>
      `).join("")}
    </div>
  `;
}

function panRenderTreatment(treatment) {
  return `
    <div class="pan-result-card">
      <h3>Treatment framework</h3>

      ${treatment.map(item => `
        <section class="pan-report-section">
          <strong>${panEscape(item.category)}</strong>

          <h4>${panEscape(item.option)}</h4>

          <p>${panEscape(item.indication)}</p>

          <strong>Cautions</strong>
          ${panListHTML(item.cautions)}
        </section>
      `).join("")}
    </div>
  `;
}

/* =========================
   25. MAIN RESULTS
========================= */

function panRenderResults(analysis) {
  if (!analysis) return;

  panInjectResultsStyles();

  const container = pan$("resultsContent");
  if (!container) return;

  container.innerHTML = `
    <div class="pan-result-card">
      <h2>PAN Clinical Assessment</h2>

      <p><strong>Joint:</strong>
        ${panEscape(PAN_JOINTS[analysis.joint]?.name || analysis.joint)}
      </p>

      <p><strong>Version:</strong>
        ${panEscape(analysis.version)}
      </p>

      <p><strong>Date:</strong>
        ${panEscape(new Date(analysis.date).toLocaleString())}
      </p>
    </div>

    ${panRenderPJIResult(analysis.pji)}

    ${panRenderDifferentialResult(analysis.differential)}

    ${panRenderQualityResult(
      analysis.quality,
      analysis.gaps
    )}

    ${panRenderNextSteps(analysis.nextSteps)}

    ${panRenderTreatment(analysis.treatment)}

    <div class="pan-result-card">
      <h3>Clinical warnings</h3>
      ${panListHTML(analysis.warnings)}
    </div>
  `;
}

/* =========================
   26. REPORT TRANSLATION
========================= */

function panTranslate(text, language) {
  if (language !== "fa") return String(text ?? "");

  const translations = {
    "Painful Arthroplasty Navigator": "تصمیم‌یار آرتروپلاستی دردناک",
    "Patient profile": "مشخصات بیمار",
    "Joint": "مفصل",
    "Patient age": "سن بیمار",
    "Sex": "جنس",
    "Surgery date": "تاریخ جراحی",
    "Implant": "ایمپلنت",
    "Fixation": "نوع فیکساسیون",
    "Pain assessment": "ارزیابی درد",
    "Pain onset": "شروع درد",
    "Pain duration": "مدت درد",
    "Pain severity": "شدت درد",
    "Pain pattern": "الگوی درد",
    "Pain location": "محل درد",
    "Pain progression": "روند درد",
    "Clinical findings": "یافته‌های بالینی",
    "Fever": "تب",
    "Wound drainage": "ترشح زخم",
    "Erythema": "قرمزی",
    "Swelling": "تورم",
    "Infection assessment": "ارزیابی عفونت",
    "ESR": "ESR",
    "CRP": "CRP",
    "Aspiration": "آسپیراسیون",
    "Synovial WBC": "تعداد گلبول سفید مایع مفصلی",
    "Synovial PMN": "درصد نوتروفیل مایع مفصلی",
    "Culture": "کشت",
    "Organism": "ارگانیسم",
    "Imaging": "تصویربرداری",
    "X-ray": "رادیوگرافی",
    "CT": "سی‌تی‌اسکن",
    "Clinical synthesis": "جمع‌بندی بالینی",
    "Differential diagnosis": "تشخیص‌های افتراقی",
    "Supporting evidence": "شواهد موافق",
    "Opposing evidence": "شواهد مخالف",
    "Limitations": "محدودیت‌ها",
    "Suggested next steps": "اقدامات پیشنهادی بعدی",
    "Treatment framework": "چارچوب درمان",
    "Clinical warnings": "هشدارهای بالینی",
    "Major criteria": "معیارهای اصلی",
    "Preoperative score": "امتیاز قبل از عمل",
    "Intraoperative score": "امتیاز حین عمل",
    "Combined score": "امتیاز نهایی ترکیبی",
    "Missing information": "اطلاعات ناقص",
    "Interpretation caveat": "ملاحظات تفسیری",
    "Not assessed": "ارزیابی نشده",
    "Unknown": "نامشخص",
    "Yes": "بله",
    "No": "خیر",
    "Positive": "مثبت",
    "Negative": "منفی"
  };

  return translations[text] || String(text ?? "");
}

function panReportField(label, value, language) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "";
  }

  return `
    <tr>
      <th>${panEscape(panTranslate(label, language))}</th>
      <td>${panEscape(value)}</td>
    </tr>
  `;
}

function panReportSection(title, content, language) {
  return `
    <section class="pan-report-section">
      <h3>${panEscape(panTranslate(title, language))}</h3>
      ${content}
    </section>
  `;
}

/* =========================
   27. FINAL REPORT
========================= */

function panBuildPatientReport(analysis, language) {
  const data = analysis.data;
  const patient = data.patient;
  const pain = data.pain;
  const clinical = data.clinical;
  const infection = data.infection;
  const imaging = data.imaging;

  const patientRows = [
    panReportField("Patient age", patient.age, language),
    panReportField("Sex", patient.sex, language),
    panReportField("Surgery date", patient.surgeryDate, language),
    panReportField("Implant", patient.implantType, language),
    panReportField("Fixation", patient.implantFixation, language)
  ].join("");

  const painRows = [
    panReportField("Pain onset", pain.onset, language),
    panReportField("Pain duration", pain.duration, language),
    panReportField("Pain severity", pain.severity, language),
    panReportField("Pain pattern", pain.pattern, language),
    panReportField("Pain location", pain.location, language),
    panReportField("Pain progression", pain.progression, language)
  ].join("");

  const clinicalRows = [
    panReportField("Fever", clinical.fever, language),
    panReportField("Wound drainage", clinical.woundDrainage, language),
    panReportField("Erythema", clinical.erythema, language),
    panReportField("Swelling", clinical.swelling, language)
  ].join("");

  const infectionRows = [
    panReportField("ESR", infection.esr, language),
    panReportField("CRP", infection.crp, language),
    panReportField("Aspiration", infection.aspiration, language),
    panReportField("Synovial WBC", infection.synovialWBC, language),
    panReportField("Synovial PMN", infection.synovialPMN, language),
    panReportField("Culture", infection.culture, language),
    panReportField("Organism", infection.cultureOrganism, language)
  ].join("");

  const imagingRows = [
    panReportField("X-ray", imaging.xray, language),
    panReportField("CT", imaging.ct, language),
    panReportField("Imaging", imaging.other, language)
  ].join("");

  return [
    panReportSection(
      "Patient profile",
      `<table>${patientRows}</table>`,
      language
    ),
    panReportSection(
      "Pain assessment",
      `<table>${painRows}</table>`,
      language
    ),
    panReportSection(
      "Clinical findings",
      `<table>${clinicalRows}</table>`,
      language
    ),
    panReportSection(
      "Infection assessment",
      `<table>${infectionRows}</table>`,
      language
    ),
    panReportSection(
      "Imaging",
      `<table>${imagingRows}</table>`,
      language
    )
  ].join("");
}

function panBuildPJIReport(analysis, language) {
  const pji = analysis.pji;

  let html = `
    <p><strong>Framework:</strong>
      ${panEscape(pji.system)}
    </p>

    <p><strong>Classification:</strong>
      ${panEscape(pji.classification)}
    </p>
  `;

  if (pji.preoperativeScore !== null &&
      pji.preoperativeScore !== undefined) {
    html += `
      <p><strong>Preoperative score:</strong>
        ${panEscape(pji.preoperativeScore)}
      </p>
    `;
  }

  if (pji.finalScore !== null &&
      pji.finalScore !== undefined) {
    html += `
      <p><strong>Combined score:</strong>
        ${panEscape(pji.finalScore)}
      </p>
    `;
  }

  html += panListHTML(
    pji.majorCriteria || [],
    "No major criterion documented."
  );

  html += panListHTML(
    pji.missing || [],
    "No missing criteria documented."
  );

  html += `<p>${panEscape(pji.caveat || "")}</p>`;

  return panReportSection(
    "Infection assessment",
    html,
    language
  );
}

function panBuildDifferentialReport(analysis, language) {
  const items = analysis.differential.map(item => `
    <section>
      <h4>${panEscape(item.diagnosis)}</h4>

      <strong>Supporting evidence</strong>
      ${panListHTML(item.supporting)}

      <strong>Opposing evidence</strong>
      ${panListHTML(item.opposing)}

      <strong>Limitations</strong>
      ${panListHTML(item.limitations)}
    </section>
  `).join("");

  return panReportSection(
    "Differential diagnosis",
    items || "<p>No diagnosis selected.</p>",
    language
  );
}

function panBuildClinicalNotesReport(analysis, language) {
  const data = analysis.data;

  const notes = [
    ["Pain notes", data.pain.notes],
    ["Clinical comments", data.clinical.comments],
    ["Infection notes", data.infection.notes],
    ["Imaging notes", data.imaging.notes],
    ["Differential review", data.differentialReview],
    ["Additional tests", data.additionalTests],
    ["Clinical synthesis", data.clinicalSynthesis],
    ["Surgeon decision", data.surgeonDecision],
    ["Treatment planning", data.treatmentPlanning]
  ];

  const html = notes
    .filter(item => item[1])
    .map(item => `
      <p>
        <strong>${panEscape(panTranslate(item[0], language))}:</strong>
        ${panEscape(item[1])}
      </p>
    `).join("");

  return panReportSection(
    "Clinical notes",
    html || "<p>No additional notes documented.</p>",
    language
  );
}

function panBuildReferencesReport(language) {
  const references = [
    "Parvizi J et al. The 2018 Definition of Periprosthetic Hip and Knee Infection. J Arthroplasty. DOI: 10.1016/j.arth.2018.02.078.",
    "McNally M et al. The EBJIS definition of periprosthetic joint infection. Bone Joint J. 2021.",
    "2025 International Consensus Meeting shoulder periprosthetic infection proceedings. Verify the exact publication and criteria before clinical implementation."
  ];

  return panReportSection(
    "References and framework",
    panListHTML(references),
    language
  );
}

/* =========================
   28. GENERATE REPORT
========================= */

function panGenerateReport() {
  let analysis = PAN_STATE.assessment;

  if (!analysis) {
    analysis = panRunAssessment();
  }

  if (!analysis) return;

  const language = PAN_STATE.reportLanguage || "en";

  const jointName =
    PAN_JOINTS[analysis.joint]?.name || analysis.joint;

  const isPersian = language === "fa";

  const reportHTML = `
    <div class="pan-report-header">
      <h1>
        ${isPersian
          ? "تصمیم‌یار آرتروپلاستی دردناک"
          : "Painful Arthroplasty Navigator"}
      </h1>

      <p>${panEscape(jointName)}</p>

      <p>
        AI-assisted design by Soheil Mehdipoor
      </p>

      <p>
        ${new Date(analysis.date).toLocaleDateString()}
      </p>
    </div>

    ${panBuildPatientReport(analysis, language)}

    ${panBuildPJIReport(analysis, language)}

    ${panBuildDifferentialReport(analysis, language)}

    ${panBuildClinicalNotesReport(analysis, language)}

    ${panReportSection(
      "Suggested next steps",
      panListHTML(
        analysis.nextSteps.map(step =>
          `${step.priority}: ${step.action} (${step.rationale})`
        )
      ),
      language
    )}

    ${panReportSection(
      "Treatment framework",
      panListHTML(
        analysis.treatment.map(item =>
          `${item.category}: ${item.option}. ${item.indication}`
        )
      ),
      language
    )}

    ${panReportSection(
      "Clinical warnings",
      panListHTML(analysis.warnings),
      language
    )}

    ${panBuildReferencesReport(language)}

    <div class="pan-report-footer">
      <p>
        This report is generated by a clinical decision-support
        tool. It does not replace independent clinical judgment,
        complete patient evaluation or validated diagnostic
        criteria.
      </p>

      <p>
        Patient information is processed locally in this browser.
        The application does not automatically save patient data.
      </p>

      <p>
        Physician review and verification are required before
        clinical use.
      </p>
    </div>
  `;

  PAN_STATE.report = {
    html: reportHTML,
    language,
    date: new Date().toISOString()
  };

  const reportContainer = pan$("reportContent");
  if (!reportContainer) {
    console.error("PAN: reportContent element not found.");
    return;
  }

  reportContainer.innerHTML = reportHTML;

  panShow("finalReport");

  const report = pan$("finalReport");

  if (report) {
    report.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }
}

/* =========================
   29. REPORT LANGUAGE
========================= */

function panUpdateLanguageButtons(language) {
  document.querySelectorAll(
    '[onclick*="panSetReportLanguage"]'
  ).forEach(button => {
    const active =
      button.getAttribute("onclick").includes(
        "'" + language + "'"
      );

    button.classList.toggle("active", active);
  });
}

function panSetReportLanguage(language) {
  if (language !== "fa" && language !== "en") {
    language = "en";
  }

  PAN_STATE.reportLanguage = language;

  panUpdateLanguageButtons(language);

  if (PAN_STATE.assessment) {
    panGenerateReport();
  }
}

/* =========================
   30. VOICE INPUT
========================= */

function panStartVoice(targetId) {
  const target = pan$(targetId);

  if (!target) {
    alert("Voice input target not found.");
    return;
  }

  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert(
      "Speech recognition is not supported by this browser. You can use keyboard voice typing instead."
    );
    return;
  }

  if (PAN_STATE.voiceRecognition) {
    try {
      PAN_STATE.voiceRecognition.stop();
    } catch (error) {
      console.warn(error);
    }
  }

  const recognition = new SpeechRecognition();

  recognition.lang = "fa-IR";
  recognition.continuous = false;
  recognition.interimResults = true;

  PAN_STATE.voiceRecognition = recognition;
  PAN_STATE.voiceTarget = targetId;

  recognition.onstart = function() {
    target.dataset.voiceActive = "true";
    target.classList.add("voice-active");
  };

  recognition.onresult = function(event) {
    let finalText = "";
    let interimText = "";

    for (
      let i = event.resultIndex;
      i < event.results.length;
      i++
    ) {
      const transcript = event.results[i][0].transcript;

      if (event.results[i].isFinal) {
        finalText += transcript;
      } else {
        interimText += transcript;
      }
    }

    target.value =
      (target.dataset.voiceOriginal || "") +
      finalText +
      interimText;
  };

  recognition.onerror = function(event) {
    console.error("PAN voice error:", event.error);

    if (event.error !== "no-speech") {
      alert("Voice recognition error: " + event.error);
    }
  };

  recognition.onend = function() {
    target.dataset.voiceActive = "false";
    target.dataset.voiceOriginal = "";
    target.classList.remove("voice-active");
    PAN_STATE.voiceRecognition = null;
  };

  target.dataset.voiceOriginal =
    target.value ? target.value + " " : "";

  try {
    recognition.start();
  } catch (error) {
    console.error(error);
    alert("Unable to start voice recognition.");
  }
}

function panInitializeVoiceButtons() {
  document.querySelectorAll(
    ".voice-btn[data-voice-for]"
  ).forEach(button => {
    if (button.dataset.panBound === "true") return;

    button.dataset.panBound = "true";

    button.addEventListener("click", function() {
      const targetId = button.dataset.voiceFor;
      panStartVoice(targetId);
    });
  });
}

/* =========================
   31. IMPLANT PROFILE EXTENSION
========================= */

function panAddImplantFields() {
  if (pan$("implantManufacturer")) return;

  const implantType = pan$("implantType");

  if (!implantType) return;

  const parent = implantType.closest(".form-field");

  if (!parent) return;

  const wrapper = document.createElement("div");
  wrapper.id = "panImplantAdditionalFields";

  wrapper.innerHTML = `
    <div class="form-grid">

      ${panTextField(
        "implantManufacturer",
        "Implant manufacturer",
        "Manufacturer"
      )}

      ${panTextField(
        "implantModel",
        "Implant model / design",
        "Model or design"
      )}

    </div>
  `;

  parent.insertAdjacentElement("afterend", wrapper);
}

/* =========================
   32. FINAL INITIALIZATION
========================= */

function panInitialize() {
  if (PAN_STATE.initialized) return;

  panInjectResultsStyles();

  panAddImplantFields();

  panAddPJIFields();

  panInitializeVoiceButtons();

  if (PAN_STATE.selectedJoint) {
    panUpdateJointButtonState();
  }

  PAN_STATE.initialized = true;

  console.log(
    "Painful Arthroplasty Navigator initialized. Version:",
    PAN_VERSION
  );
}

/* =========================
   33. GLOBAL EXPORTS
========================= */

window.panSelectJoint = panSelectJoint;
window.panRunAssessment = panRunAssessment;
window.panGenerateReport = panGenerateReport;
window.panSetReportLanguage = panSetReportLanguage;
window.panStartVoice = panStartVoice;
window.panInitialize = panInitialize;

/* =========================
   34. APPLICATION START
========================= */

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    panInitialize,
    { once: true }
  );
} else {
  panInitialize();
}

/* =========================
   END OF PAN MVP
   Version 3.0.0
========================= */
/* =========================
   FIX: JOINT-SPECIFIC PJI FIELDS
========================= */

function panUpdatePJIFieldsForJoint(joint) {
  const fields = document.querySelectorAll(
    "#panAdvancedPJIFields .form-field"
  );

  fields.forEach(field => {
    const label = field.querySelector("label");

    if (!label) return;

    const isShoulderField =
      label.textContent.trim().startsWith("Shoulder:");

    if (isShoulderField) {
      field.style.display =
        (joint === "TSA" || joint === "RSA")
          ? ""
          : "none";
    }
  });
}

const panOriginalSelectJoint = window.panSelectJoint;

window.panSelectJoint = function(joint) {
  panOriginalSelectJoint(joint);
  panUpdatePJIFieldsForJoint(joint);
};
