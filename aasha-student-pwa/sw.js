/**
 * Aasha Student PWA — Offline-First Service Worker (v2.1)
 * FOCUS-UNIT-PHASE-G-003: Pre-caches 5-Tab PWA Shell, teas_content.db.gz, and all 11 Certified HTML5 Chapters.
 */
export const CACHE_VERSION = "aasha-student-pwa-v2.2";

export const LEARN_ARENA_26_BUNDLES = [
  "/chapters/NCERT-G06-MATH-CH07-FRACTIONS_Learning.html",
  "/chapters/NCERT-G06-MATH-CH07-FRACTIONS_Arena.html",
  "/chapters/NCERT-G07-MATH-CH11-PERIMETER-AREA_Learning.html",
  "/chapters/NCERT-G07-MATH-CH11-PERIMETER-AREA_Arena.html",
  "/chapters/NCERT-G08-MATH-CH08-COMPARING-QUANTITIES_Learning.html",
  "/chapters/NCERT-G08-MATH-CH08-COMPARING-QUANTITIES_Arena.html",
  "/chapters/NCERT-G09-SCI-CH08-FORCE-MOTION_Learning.html",
  "/chapters/NCERT-G09-SCI-CH08-FORCE-MOTION_Arena.html",
  "/chapters/NCERT-G09-SCI-CH10-WORK-ENERGY_Learning.html",
  "/chapters/NCERT-G09-SCI-CH10-WORK-ENERGY_Arena.html",
  "/chapters/NCERT-G10-MATH-CH02-POLYNOMIALS_Learning.html",
  "/chapters/NCERT-G10-MATH-CH02-POLYNOMIALS_Arena.html",
  "/chapters/NCERT-G10-SCI-CH06-LIFE-PROCESSES-PHOTOSYNTHESIS_Learning.html",
  "/chapters/NCERT-G10-SCI-CH06-LIFE-PROCESSES-PHOTOSYNTHESIS_Arena.html",
  "/chapters/NCERT-G10-SCI-CH12-ELECTRICITY-OHMS-LAW_Learning.html",
  "/chapters/NCERT-G10-SCI-CH12-ELECTRICITY-OHMS-LAW_Arena.html",
  "/chapters/NCVET-PSSCIVE-L3-IT-DIGITAL-VILLAGE-LEDGER_Learning.html",
  "/chapters/NCVET-PSSCIVE-L3-IT-DIGITAL-VILLAGE-LEDGER_Arena.html",
  "/chapters/NCVET-PSSCIVE-L4-AGRI-PRECISION-DRIP-JAL-SEVA_Learning.html",
  "/chapters/NCVET-PSSCIVE-L4-AGRI-PRECISION-DRIP-JAL-SEVA_Arena.html",
  "/chapters/NCVET_PSSCIVE_L3_IT_DataEntry_Learning.html",
  "/chapters/NCVET_PSSCIVE_L3_IT_DataEntry_Arena.html",
  "/chapters/NCVET_PSSCIVE_L4_Agri_SolarDrip_Learning.html",
  "/chapters/NCVET_PSSCIVE_L4_Agri_SolarDrip_Arena.html",
  "/chapters/NCVET_PSSCIVE_L4_Food_SolarDehydrator_Learning.html",
  "/chapters/NCVET_PSSCIVE_L4_Food_SolarDehydrator_Arena.html"
];

export const CERTIFIED_CHAPTER_BUNDLES = [
  "/chapters/ncert_economics_ch1_modal.html",
  "/chapters/business_studies_class12_ch1_ch2.html",
  "/chapters/Accounting_Class11_OneShot_Master_Interactive.html",
  "/chapters/Quadratic_Equations_Class10_Pro.html",
  "/chapters/Quadratic_Equations_Class10_Gamified.html",
  "/chapters/Class_8_MS_Access_Interactive_Learning.html",
  "/chapters/ComparingQuantities_Percentage_Class8_Gamified_v5.html",
  "/chapters/Fractions_Gamified_v5_3.html",
  "/chapters/Perimeter_Area_Gamified_v5_2.html",
  "/chapters/Polynomials_Class10_Gamified_v5.html",
  "/chapters/Electric_Circuits_Class7_Gamified_v5.html",
  "/chapters/Motion_And_Force_Class9_Gamified_v5.html",
  "/chapters/Chemical_Effects_Of_Current_Class8_Gamified_v5.html",
  "/chapters/Acids_Bases_And_Salts_Class7_Gamified_v5.html",
  "/chapters/Light_Shadows_And_Reflections_Class6_Gamified_v5.html",
  "/chapters/Linear_Equations_Two_Variables_Class9_Gamified_v5.html",
  "/chapters/Mensuration_3D_Solids_Class8_Gamified_v5.html",
  "/chapters/Life_Processes_Human_Heart_Class10_Gamified_v5.html",
  "/chapters/Story_Of_Village_Palampur_Class9_Gamified_v5.html",
  "/chapters/Data_Handling_Mean_Median_Mode_Class7_Gamified_v5.html",
  "/chapters/Force_And_Pressure_Class8_Gamified_v5.html",
  "/chapters/Trigonometry_Heights_And_Distances_Class10_Gamified_v5.html",
  "/chapters/Structure_Of_The_Atom_Bohr_Orbits_Class9_Gamified_v5.html",
  "/chapters/Algebraic_Identities_And_Factorisation_Class8_Gamified_v5.html",
  "/chapters/Heat_Transfer_Conduction_Convection_Radiation_Class7_Gamified_v5.html",
  "/chapters/Magnetic_Effects_Of_Electric_Current_Class10_Gamified_v5.html"
];

export const K12_HITL_ARENA_ROUTES = [
  "/hitl-arena/NCERT-G01-MATH-COUNT",
  "/hitl-arena/NCERT-G02-MATH-PATTERNS",
  "/hitl-arena/NCERT-G03-MATH-FAIR-SHARE",
  "/hitl-arena/NCERT-G04-MATH-FRACTIONS",
  "/hitl-arena/NCERT-G05-MATH-AREA-BOUNDARY",
  "/hitl-arena/NCERT-G06-MATH-FRACTIONS",
  "/hitl-arena/NCERT-G07-SCI-ELECTRIC",
  "/hitl-arena/NCERT-G08-MATH-COMPARING-QUANTITIES",
  "/hitl-arena/NCERT-G09-BIO-HEART-3D",
  "/hitl-arena/NCERT-G10-SCI-ELECTRICITY",
  "/hitl-arena/NCERT-G11-CHEM-BONDING",
  "/hitl-arena/NCERT-G12-PHY-ELECTROSTATICS",
  "/hitl-arena/NCERT-G06-SCI-MAGNETS",
  "/hitl-arena/NCERT-G08-SCI-FORCE-PRESSURE",
  "/hitl-arena/NCERT-G09-MATH-LINEAR-EQ",
  "/hitl-arena/NCERT-G10-MATH-QUADRATICS",
  "/hitl-arena/NCERT-G11-PHY-KINEMATICS",
  "/hitl-arena/NCERT-G11-MATH-TRIGONOMETRY",
  "/hitl-arena/NCERT-G12-MATH-CALCULUS",
  "/hitl-arena/NCERT-G12-CS-ALGORITHMS",
  "/hitl-arena/NCERT-G08-GEO-RESOURCES",
  "/hitl-arena/NCERT-G09-ECON-PALAMPUR",
  "/hitl-arena/NCERT-G10-CHEM-ACIDS-BASES",
  "/hitl-arena/NCERT-G10-BIO-HEREDITY",
  "/hitl-arena/NCERT-G01-HIN-VARNAMALA",
  "/hitl-arena/NCERT-G03-EVS-WATER",
  "/hitl-arena/NCERT-G04-MATH-MULTIPLICATION",
  "/hitl-arena/NCERT-G05-EVS-PLANTS"
];

export const PRECACHE_ASSETS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/src/app.js",
  "/src/rewards.js",
  "/src/sync.js",
  "/src/features/seva_certificate.js",
  "/src/features/studio_compiler.js",
  "/src/features/hitl_queue.js",
  "/src/features/resilience_queues.js",
  "/src/features/field_rollout.js",
  "/src/features/cold_boot_release.js",
  "/src/features/solar_og_hachi.js",
  "/src/features/attendance_dignity.js",
  "/src/features/weekly_sw_cache.js",
  "/src/features/peer_voice_qr.js",
  "/src/features/verified_modules_hub.js",
  "/teas_content.db.gz",
  "/api/catalogue/teas-sqlite-manifest",
  "/api/catalogue/learn-arena-modules",
  "/api/k12-curriculum",
  "/api/k12-curriculum/stats",
  "/api/k12-curriculum/teas-telemetry/export-pack",
  "/api/k12-curriculum/teas-telemetry/low-mastery",
  "/api/k12-curriculum/remediation-worksheets",
  "/api/hitl-arena/reviews",
  "/api/studio/pdf-compile-jobs",
  "/api/student/custom-pdf-mastery/export-pack",
  "/api/sync/export-custom-pdf-cohort-pack",
  "/api/studio/lan-pack-shares",
  "/api/studio/batch-benchmarks",
  "/api/student/stu_local_01/seva-certificate",
  "/api/verified-modules",
  "/api/platform/3plane-status",
  ...K12_HITL_ARENA_ROUTES,
  ...CERTIFIED_CHAPTER_BUNDLES,
  ...LEARN_ARENA_26_BUNDLES
];

export const NETWORK_FIRST_API_PATHS = [
  "/api/verified-modules",
  "/api/platform/3plane-status",
];

export function isNetworkFirstApiRequest(url = "") {
  try {
    const pathname = new URL(String(url), "http://localhost").pathname;
    return NETWORK_FIRST_API_PATHS.includes(pathname);
  } catch (_err) {
    return false;
  }
}

if (typeof self !== "undefined" && typeof self.addEventListener === "function") {
  self.addEventListener("install", (event) => {
    event.waitUntil(
      caches.open(CACHE_VERSION).then((cache) => cache.addAll(PRECACHE_ASSETS)).then(() => self.skipWaiting())
    );
  });

  self.addEventListener("activate", (event) => {
    event.waitUntil(
      caches.keys().then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))
      ).then(() => self.clients.claim())
    );
  });

  self.addEventListener("fetch", (event) => {
    const req = event.request;
    if (req.method !== "GET") return;
    if (isNetworkFirstApiRequest(req.url)) {
      event.respondWith(
        fetch(req)
          .then((res) => {
            if (res && res.status === 200) {
              const clone = res.clone();
              caches.open(CACHE_VERSION).then((cache) => cache.put(req, clone));
            }
            return res;
          })
          .catch(() => caches.match(req))
      );
      return;
    }
    event.respondWith(
      caches.match(req).then((cached) => {
        const networkFetch = fetch(req)
          .then((res) => {
            if (res && res.status === 200) {
              const clone = res.clone();
              caches.open(CACHE_VERSION).then((cache) => cache.put(req, clone));
            }
            return res;
          })
          .catch(() => cached || caches.match("/index.html"));
        return cached || networkFetch;
      })
    );
  });
}
