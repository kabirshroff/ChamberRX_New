var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_config = require("dotenv/config");
var import_genai = require("@google/genai");
var import_express = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_vite = require("vite");
var import_xml2js = require("xml2js");
var import_googleapis = require("googleapis");
var import_node_cron = __toESM(require("node-cron"), 1);
var import_supabase_js = require("@supabase/supabase-js");
var import_nodemailer = __toESM(require("nodemailer"), 1);

// src/lib/launchValidation.ts
function validateDoctorLaunch(doctor) {
  if (!doctor) {
    const defaultIncomplete = [
      {
        id: "chamber-location",
        name: "Chamber Location",
        description: "Add at least one chamber location.",
        isCompleted: false,
        tab: "chamber",
        fieldId: "chamber-address-input",
        iconName: "MapPin"
      },
      {
        id: "visiting-hours",
        name: "Visiting Hours",
        description: "Add at least one valid appointment schedule.",
        isCompleted: false,
        tab: "hours",
        fieldId: "schedule-section",
        iconName: "Calendar"
      },
      {
        id: "appointment-settings",
        name: "Appointment Settings",
        description: "Enable and configure appointment booking.",
        isCompleted: false,
        tab: "settings",
        fieldId: "appointment-settings-section",
        iconName: "Settings"
      }
    ];
    return {
      isLaunchReady: false,
      incompleteItems: defaultIncomplete,
      completedItems: [],
      allItems: defaultIncomplete
    };
  }
  const hasChamberLocation = Boolean(
    doctor.clinicAddress && String(doctor.clinicAddress).trim().length > 0
  );
  let hasVisitingHours = false;
  if (doctor.officeHours) {
    try {
      const parsed = typeof doctor.officeHours === "string" ? JSON.parse(doctor.officeHours) : doctor.officeHours;
      if (Array.isArray(parsed)) {
        hasVisitingHours = parsed.some(
          (s) => (s.isOpen === true || s.isActive === true) && Boolean(s.startTime && String(s.startTime).trim().length > 0) && Boolean(s.endTime && String(s.endTime).trim().length > 0)
        );
      }
    } catch (e) {
    }
  }
  const hasAppointmentSettings = Boolean(
    doctor.confirmationMode === "automated" || doctor.confirmationMode === "manual" || doctor.consultationFee !== void 0 && doctor.consultationFee !== null && String(doctor.consultationFee).trim().length > 0 || doctor.tokenSystemEnabled !== void 0
  );
  const allItems = [
    {
      id: "chamber-location",
      name: "Chamber Location",
      description: "Add at least one chamber location.",
      isCompleted: hasChamberLocation,
      tab: "chamber",
      fieldId: "chamber-address-input",
      iconName: "MapPin"
    },
    {
      id: "visiting-hours",
      name: "Visiting Hours",
      description: "Add at least one valid appointment schedule.",
      isCompleted: hasVisitingHours,
      tab: "hours",
      fieldId: "schedule-section",
      iconName: "Calendar"
    },
    {
      id: "appointment-settings",
      name: "Appointment Settings",
      description: "Enable and configure appointment booking.",
      isCompleted: hasAppointmentSettings,
      tab: "settings",
      fieldId: "appointment-settings-section",
      iconName: "Settings"
    }
  ];
  const incompleteItems = allItems.filter((item) => !item.isCompleted);
  const completedItems = allItems.filter((item) => item.isCompleted);
  const isLaunchReady = incompleteItems.length === 0;
  return {
    isLaunchReady,
    incompleteItems,
    completedItems,
    allItems
  };
}

// server.ts
delete globalThis.__dirname;
delete globalThis.__filename;
var cachedBdtRate = 118;
var lastRateFetch = 0;
async function getBdtRate() {
  const now = Date.now();
  if (now - lastRateFetch > 1e3 * 60 * 60) {
    try {
      const res = await fetch("https://open.er-api.com/v6/latest/USD");
      const data = await res.json();
      if (data && data.rates && data.rates.BDT) {
        cachedBdtRate = data.rates.BDT;
        lastRateFetch = now;
      }
    } catch (e) {
      console.error("Failed to fetch exchange rate, using cached", e);
    }
  }
  return cachedBdtRate;
}
async function sendAdminNotification(type, details) {
  const adminEmail = "aymanjahin29@gmail.com";
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !port || !user || !pass) {
    console.log("Admin Notification skipped: SMTP credentials not configured.");
    return;
  }
  try {
    const transporter = import_nodemailer.default.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass }
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM || user,
      to: adminEmail,
      subject: `ChamberRX Alert: ${type}`,
      text: `You have received a new ${type}.

Details:
${details}`
    });
    console.log(`[Admin Alert] Sent: ${type}`);
  } catch (err) {
    console.error("[Admin Alert Error]", err);
  }
}
async function startServer() {
  console.log("[server] Starting server initialization...");
  const app = (0, import_express.default)();
  const PORT = process.env.PORT || 3e3;
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;
  const supabase = supabaseUrl && supabaseAnonKey ? (0, import_supabase_js.createClient)(supabaseUrl, supabaseAnonKey) : null;
  app.use(import_express.default.json({ limit: "50mb" }));
  app.use(import_express.default.urlencoded({ extended: true, limit: "50mb" }));
  app.post("/api/send-email", async (req, res) => {
    try {
      const { to, subject, text, html } = req.body;
      const host = process.env.SMTP_HOST;
      const port = Number(process.env.SMTP_PORT);
      const user = process.env.SMTP_USER;
      const pass = process.env.SMTP_PASS;
      const from = process.env.SMTP_FROM || user;
      if (!user || !pass) {
        return res.status(500).json({ error: "SMTP credentials are not configured on the server." });
      }
      const transporter = import_nodemailer.default.createTransport({
        host,
        port,
        secure: port === 465,
        auth: {
          user,
          pass
        }
      });
      await transporter.sendMail({
        from,
        to,
        subject,
        text,
        html
      });
      res.json({ success: true, messageId: "fire-and-forget-initiated" });
    } catch (error) {
      console.error("Email API setup error:", error);
      res.status(500).json({ error: error.message || "Failed to initiate email" });
    }
  });
  const communicationLogs = [];
  function recordCommunicationLog(entry) {
    const item = {
      id: `comm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: entry.timestamp || (/* @__PURE__ */ new Date()).toISOString(),
      ...entry
    };
    communicationLogs.unshift(item);
    if (communicationLogs.length > 1e3) {
      communicationLogs.length = 1e3;
    }
  }
  function parseSmsGatewayResult(rawText) {
    try {
      const json = JSON.parse(rawText);
      const code = json?.response_code ?? json?.code;
      const msg = json?.success_message || json?.error_message || json?.message || "";
      if (Number(code) === 202) {
        return {
          accepted: true,
          summary: msg ? `Submitted (${code}): ${String(msg).slice(0, 80)}` : "Submitted to SMS gateway (Code 202)"
        };
      }
      return {
        accepted: false,
        summary: msg ? `Gateway error (${code ?? "ERR"}): ${String(msg).slice(0, 80)}` : `Gateway rejected (Code ${code ?? "unknown"})`
      };
    } catch {
      const trimmed = (rawText || "").trim();
      return {
        accepted: false,
        summary: trimmed ? `Unrecognized response: ${trimmed.slice(0, 80)}` : "Empty gateway response"
      };
    }
  }
  app.get("/api/communication/overview", (req, res) => {
    const doctorId = req.query.doctorId || "";
    const emailServiceConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
    const logs = doctorId ? communicationLogs.filter((l) => l.doctorId === doctorId) : [];
    res.json({
      emailServiceConfigured,
      smsGatewayConfigured: true,
      logs
    });
  });
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", supabaseConfigured: Boolean(supabase) });
  });
  app.get("/api/unshorten-url", async (req, res) => {
    try {
      const shortUrl = req.query.url;
      if (!shortUrl) {
        return res.status(400).json({ error: "URL is required" });
      }
      const response = await fetch(shortUrl, {
        method: "HEAD",
        redirect: "follow",
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
        }
      });
      return res.json({ url: response.url });
    } catch (e) {
      console.error("URL unshorten error:", e);
      return res.status(500).json({ error: e.message });
    }
  });
  function getRequestBaseUrl(req) {
    const host = req.get("host") || "chamberrx.org";
    const proto = req.get("x-forwarded-proto") || (req.secure ? "https" : "http");
    if (host.includes("run.app") || host.includes("localhost") || host.includes("127.0.0.1")) {
      return `${proto}://${host}`;
    }
    return `https://${host}`;
  }
  function formatDoctorSlug(name) {
    if (!name) return "doctor";
    return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "") || "doctor";
  }
  function getDoctorPermanentSlugServer(doc) {
    if (!doc) return "doctor";
    if (doc.slug) return doc.slug;
    if (doc.permanentSlug) return doc.permanentSlug;
    if (doc.configs) {
      try {
        const parsed = JSON.parse(doc.configs);
        if (Array.isArray(parsed)) {
          const slugConfig = parsed.find((c) => c.id === "slug-settings" || c.permanentSlug);
          if (slugConfig?.permanentSlug) return slugConfig.permanentSlug;
        } else if (parsed && parsed.permanentSlug) {
          return parsed.permanentSlug;
        }
      } catch (e) {
      }
    }
    return formatDoctorSlug(doc.name || doc.id);
  }
  function escapeXmlValue(unsafe) {
    return (unsafe || "").replace(/[<>&'"]/g, (c) => {
      switch (c) {
        case "<":
          return "&lt;";
        case ">":
          return "&gt;";
        case "&":
          return "&amp;";
        case "'":
          return "&apos;";
        case '"':
          return "&quot;";
        default:
          return c;
      }
    });
  }
  app.get("/robots.txt", (req, res) => {
    const baseUrl = getRequestBaseUrl(req);
    const robotsContent = `User-agent: *
Allow: /
Allow: /specialties
Allow: /signup
Allow: /login
Disallow: /admin
Disallow: /dashboard/
Disallow: /tv
Disallow: /api/

# Dynamic Sitemaps
Sitemap: ${baseUrl}/sitemap.xml
Sitemap: https://chamberrx.org/sitemap.xml
`;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.send(robotsContent);
  });
  app.get("/sitemap.xml", async (req, res) => {
    try {
      const baseUrl = getRequestBaseUrl(req);
      const canonicalBase = "https://chamberrx.org";
      const today = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
      let doctorsList = [];
      if (supabase) {
        const { data, error } = await supabase.from("doctors").select("id, name, status, specialty, requestedSpecialty, district, clinicAddress, profilePicture, customDomain").eq("status", "approved");
        if (!error && data) {
          doctorsList = data;
        }
      }
      const approvedDoctors = doctorsList.filter((doc) => {
        if (!doc) return false;
        if (doc.id === "demo-doc-1") return false;
        const status = (doc.status || "approved").toLowerCase();
        return status === "approved" && doc.name && doc.name.trim().length > 0;
      });
      const staticUrls = [
        {
          loc: `${baseUrl}/`,
          lastmod: today,
          changefreq: "daily",
          priority: "1.0"
        },
        {
          loc: `${baseUrl}/specialties`,
          lastmod: today,
          changefreq: "daily",
          priority: "0.8"
        },
        {
          loc: `${baseUrl}/signup`,
          lastmod: today,
          changefreq: "monthly",
          priority: "0.7"
        },
        {
          loc: `${baseUrl}/login`,
          lastmod: today,
          changefreq: "monthly",
          priority: "0.5"
        }
      ];
      const doctorUrls = approvedDoctors.map((doc) => {
        const slug = getDoctorPermanentSlugServer(doc);
        const loc = `${baseUrl}/${slug}`;
        const rawName = (doc.name || "Doctor").trim();
        const displayName = rawName.toLowerCase().startsWith("dr.") ? rawName : `Dr. ${rawName}`;
        const specialty = doc.specialty || doc.requestedSpecialty || "Healthcare Specialist";
        const district = doc.district || doc.clinicAddress || "Bangladesh";
        const imageUrl = doc.profilePicture || "";
        let imageXml = "";
        if (imageUrl && (imageUrl.startsWith("http") || imageUrl.startsWith("/"))) {
          const fullImg = imageUrl.startsWith("http") ? imageUrl : `${baseUrl}${imageUrl}`;
          imageXml = `
    <image:image>
      <image:loc>${escapeXmlValue(fullImg)}</image:loc>
      <image:title>${escapeXmlValue(`${displayName} - ${specialty}`)}</image:title>
      <image:caption>${escapeXmlValue(`Official profile and chamber appointment booking for ${displayName} (${specialty}) in ${district}`)}</image:caption>
    </image:image>`;
        }
        return `  <url>
    <loc>${escapeXmlValue(loc)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>${imageXml}
  </url>`;
      });
      const staticEntriesXml = staticUrls.map((s) => `  <url>
    <loc>${escapeXmlValue(s.loc)}</loc>
    <lastmod>${s.lastmod}</lastmod>
    <changefreq>${s.changefreq}</changefreq>
    <priority>${s.priority}</priority>
  </url>`).join("\n");
      const xmlResult = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${staticEntriesXml}
${doctorUrls.join("\n")}
</urlset>`.trim();
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=3600");
      res.send(xmlResult);
    } catch (err) {
      console.error("Error generating sitemap.xml:", err);
      res.status(500).setHeader("Content-Type", "text/plain").send("Error generating sitemap");
    }
  });
  app.get("/api/sitemap/stats", async (req, res) => {
    try {
      let approvedCount = 0;
      let totalDoctors = 0;
      if (supabase) {
        const { data } = await supabase.from("doctors").select("id, name, status, specialty");
        if (data) {
          totalDoctors = data.length;
          approvedCount = data.filter((d) => (d.status || "approved").toLowerCase() === "approved" && d.id !== "demo-doc-1").length;
        }
      }
      res.json({
        success: true,
        staticRoutesCount: 4,
        approvedDoctorRoutesCount: approvedCount,
        totalIndexedUrls: 4 + approvedCount,
        sitemapUrl: `${getRequestBaseUrl(req)}/sitemap.xml`,
        canonicalSitemapUrl: "https://chamberrx.org/sitemap.xml",
        generatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    } catch (err) {
      res.status(500).json({ error: err.message || "Failed to fetch sitemap stats" });
    }
  });
  let cachedDoctorsData = null;
  let cachedDoctorsTimestamp = 0;
  const DOCTORS_CACHE_TTL_MS = 60 * 1e3;
  app.get("/api/doctors", async (req, res) => {
    if (!supabase) {
      return res.status(503).json({ error: "Supabase not configured on server" });
    }
    const now = Date.now();
    if (cachedDoctorsData && now - cachedDoctorsTimestamp < DOCTORS_CACHE_TTL_MS) {
      return res.json(cachedDoctorsData);
    }
    try {
      const { data, error } = await supabase.from("doctors").select("*");
      if (error) {
        console.error("Server error fetching doctors from Supabase:", error);
        return res.status(500).json({ error: error.message });
      }
      cachedDoctorsData = data || [];
      cachedDoctorsTimestamp = now;
      res.json(cachedDoctorsData);
    } catch (err) {
      console.error("Server exception fetching doctors:", err);
      res.status(500).json({ error: err.message || "Failed to fetch doctors" });
    }
  });
  async function sendDoctorSignupEmail(doctor) {
    if (!doctor.email) return;
    try {
      const host = process.env.SMTP_HOST;
      const port = Number(process.env.SMTP_PORT);
      const user = process.env.SMTP_USER;
      const pass = process.env.SMTP_PASS;
      const from = process.env.SMTP_FROM || user;
      if (!user || !pass) {
        console.log("Doctor signup email skipped: SMTP credentials not configured.");
        return;
      }
      const transporter = import_nodemailer.default.createTransport({
        host,
        port,
        secure: port === 465,
        auth: {
          user,
          pass
        }
      });
      const doctorName = doctor.name || "Doctor";
      const subject = `Welcome to ChamberRX, ${doctorName}!`;
      const html = `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
          <h2 style="color: #2563eb;">Welcome to ChamberRX!</h2>
          <p>Dear <strong>${doctorName}</strong>,</p>
          <p>Thank you for signing up and submitting your details. We have received your application.</p>
          <p>Our team will review your details and get back to you shortly.</p>
          <p>If you have any questions, feel free to contact our support.</p>
          <br/>
          <p>Best regards,</p>
          <p><strong>The ChamberRX Team</strong></p>
        </div>
      `;
      await transporter.sendMail({
        from,
        to: doctor.email,
        subject,
        html
      });
      console.log(`Signup email sent to doctor: ${doctor.email}`);
    } catch (err) {
      console.error("Error sending doctor signup email:", err);
    }
  }
  app.post("/api/doctors", async (req, res) => {
    if (!supabase) {
      return res.status(503).json({ error: "Supabase not configured on server" });
    }
    try {
      const doctor = req.body;
      if (doctor.mobile || doctor.email || doctor.bmdc) {
        const orConditions = [];
        if (doctor.mobile) orConditions.push(`mobile.eq.${doctor.mobile}`);
        if (doctor.email) orConditions.push(`email.eq.${doctor.email}`);
        if (doctor.bmdc) orConditions.push(`bmdc.eq.${doctor.bmdc}`);
        if (orConditions.length > 0) {
          const { data: existingRejected } = await supabase.from("doctors").select("id, status, email, mobile, bmdc").or(orConditions.join(",")).eq("status", "rejected");
          if (existingRejected && existingRejected.length > 0) {
            for (const doc of existingRejected) {
              const suffix = "_rejected_" + Date.now();
              await supabase.from("doctors").update({
                email: doc.email ? doc.email + suffix : null,
                mobile: doc.mobile ? doc.mobile + suffix : null,
                bmdc: doc.bmdc ? doc.bmdc + suffix : null
              }).eq("id", doc.id);
            }
          }
        }
      }
      const { error } = await supabase.from("doctors").insert([doctor]);
      if (error) {
        if (error.code === "23505") {
          return res.json({ success: true, message: "Doctor already exists" });
        }
        console.error("Server error inserting doctor:", error);
        return res.status(500).json({ error: error.message });
      }
      sendDoctorSignupEmail(doctor).catch(console.error);
      sendAdminNotification("New Request", `A new doctor has registered.
Name: ${doctor.name}
Mobile: ${doctor.mobile}
Email: ${doctor.email}
Specialty: ${doctor.specialty}`).catch(console.error);
      cachedDoctorsData = null;
      res.json({ success: true });
    } catch (err) {
      console.error("Server exception inserting doctor:", err);
      res.status(500).json({ error: err.message || "Failed to insert doctor" });
    }
  });
  app.post("/api/doctors/:id/view", async (req, res) => {
    if (!supabase) return res.status(503).json({ error: "Supabase not configured" });
    try {
      const { id } = req.params;
      const { data: doc, error: fetchErr } = await supabase.from("doctors").select("profileViews").eq("id", id).single();
      if (fetchErr) return res.status(400).json({ error: fetchErr.message });
      const newViews = (doc.profileViews || 0) + 1;
      const { error: updateErr } = await supabase.from("doctors").update({ profileViews: newViews }).eq("id", id);
      if (updateErr) return res.status(400).json({ error: updateErr.message });
      res.json({ success: true, profileViews: newViews });
    } catch (err) {
      console.error("Server exception tracking view:", err);
      res.status(500).json({ error: err.message });
    }
  });
  app.put("/api/doctors/:id", async (req, res) => {
    if (!supabase) {
      return res.status(503).json({ error: "Supabase not configured on server" });
    }
    try {
      const { id } = req.params;
      const updates = { ...req.body };
      delete updates.id;
      delete updates.created_at;
      const validCols = ["name", "nameBn", "specialty", "specialistDocument", "education", "degrees", "mobile", "email", "password", "bmdc", "clinicContact", "patientEmails", "services", "serviceDescriptions", "serviceDescriptionsBn", "serviceNamesBn", "officeHours", "overrides", "ranges", "configs", "clinicAddress", "clinicAddressBn", "division", "district", "aboutBn", "requestedSpecialty", "requestedProfilePicture", "profilePicture", "nidPicture", "clinicPicture", "googleMapsUrl", "scheduleDetails", "about", "confirmationMode", "enableBangla", "plan", "customDomain", "webPageState", "tokenSystemEnabled", "status", "trialStartedAt", "smsCredits", "profileViews"];
      Object.keys(updates).forEach((k) => {
        if (updates[k] === void 0 || !validCols.includes(k)) delete updates[k];
      });
      let shouldSendIndexingNotification = false;
      let shouldSendNameChangeNotification = false;
      let doctorData = null;
      let previousDoctorName = "";
      let newDoctorName = "";
      try {
        const { data: existingDoc } = await supabase.from("doctors").select("*").eq("id", id).single();
        if (existingDoc) {
          doctorData = existingDoc;
          previousDoctorName = (existingDoc.name || "").trim();
          newDoctorName = (updates.name !== void 0 ? updates.name : existingDoc.name || "").trim();
          if (previousDoctorName && newDoctorName && previousDoctorName.toLowerCase() !== newDoctorName.toLowerCase()) {
            shouldSendNameChangeNotification = true;
          }
          if (updates.webPageState === "Indexing" && (existingDoc.webPageState === "Incomplete" || !existingDoc.webPageState)) {
            shouldSendIndexingNotification = true;
          }
        }
      } catch (e) {
        console.warn("Could not check prior doctor record:", e);
      }
      if (updates.webPageState === "Active") {
        const docToValidate = { ...doctorData || {}, ...updates };
        const validation = validateDoctorLaunch(docToValidate);
        if (!validation.isLaunchReady) {
          return res.status(400).json({
            error: "Cannot launch website: essential setup requirements are incomplete.",
            validation
          });
        }
      }
      const { error } = await supabase.from("doctors").update(updates).eq("id", id);
      if (error) {
        console.error("Server error updating doctor:", error);
        return res.status(500).json({ error: error.message });
      }
      if (updates.smsCredits !== void 0 && doctorData) {
        const newCredits = Number(updates.smsCredits);
        const oldCredits = Number(doctorData.smsCredits);
        console.log(`[SMS Credit Check] Manual update detected. Old: ${oldCredits}, New: ${newCredits}, Email: ${updates.email || doctorData.email}`);
        if (newCredits === 10 && oldCredits !== 10) {
          console.log(`[SMS Credit Check] Triggering LOW balance email...`);
          sendSmsBalanceNotificationEmail({ ...doctorData, ...updates }, "low").catch((err) => console.error("[SMS Credit Check] Email Promise Error:", err));
        } else if (newCredits === 0 && oldCredits !== 0) {
          console.log(`[SMS Credit Check] Triggering ZERO balance email...`);
          sendSmsBalanceNotificationEmail({ ...doctorData, ...updates }, "zero").catch((err) => console.error("[SMS Credit Check] Email Promise Error:", err));
        } else {
          console.log(`[SMS Credit Check] No email triggered. Threshold not matched.`);
        }
      }
      if (shouldSendNameChangeNotification && doctorData) {
        const permanentSlug = getDoctorPermanentSlugServer(doctorData);
        const lockedUrl = `https://chamberrx.org/${permanentSlug}`;
        const bmdcReg = updates.bmdc || doctorData.bmdc || "N/A";
        const docSpecialty = updates.specialty || doctorData.specialty || "General Practitioner";
        const docEmail = updates.email || doctorData.email || "N/A";
        const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
        const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
        if (clientEmail && clientEmail !== "undefined" && privateKey && privateKey !== "undefined") {
          try {
            const jwtClient = new import_googleapis.google.auth.JWT({
              email: clientEmail,
              key: privateKey,
              scopes: ["https://www.googleapis.com/auth/indexing"]
            });
            await jwtClient.authorize();
            await import_googleapis.google.indexing("v3").urlNotifications.publish({
              auth: jwtClient,
              requestBody: {
                url: lockedUrl,
                type: "URL_UPDATED"
              }
            });
            console.log(`[Google Indexing] Dispatched URL_UPDATED for permanent URL ${lockedUrl} after doctor name update`);
          } catch (indexingErr) {
            console.warn("[Google Indexing] Could not notify Google Indexing API:", indexingErr);
          }
        }
        const host = process.env.SMTP_HOST;
        const port = Number(process.env.SMTP_PORT);
        const user = process.env.SMTP_USER;
        const pass = process.env.SMTP_PASS;
        const from = process.env.SMTP_FROM || user;
        if (user && pass) {
          try {
            const transporter = import_nodemailer.default.createTransport({
              host,
              port,
              secure: port === 465,
              auth: { user, pass }
            });
            await transporter.sendMail({
              from,
              to: "chamberrx7@gmail.com",
              subject: `[ChamberRx Alert] Doctor Name Updated: Dr. ${previousDoctorName} \u2794 Dr. ${newDoctorName}`,
              html: `
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
                  <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 16px;">
                    <span style="background-color: #eef2ff; color: #4338ca; padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 700; text-transform: uppercase;">Profile Update Alert</span>
                  </div>
                  <h2 style="color: #1e293b; margin: 0 0 16px 0; font-size: 20px; font-weight: 700;">\u{1F468}\u200D\u2695\uFE0F Doctor Name Updated (URL Preserved)</h2>
                  <p style="color: #475569; font-size: 15px; line-height: 1.6; margin-bottom: 20px;">
                    A registered doctor has updated their full name in the ChamberRx portal. Their permanent canonical URL remains locked and unchanged to preserve all links and QR codes.
                  </p>

                  <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; margin-bottom: 20px;">
                    <div style="margin-bottom: 14px; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0;">
                      <p style="margin: 0 0 6px 0; font-size: 13px; color: #64748b; font-weight: 600; text-transform: uppercase;">Name Comparison</p>
                      <p style="margin: 0 0 4px 0; font-size: 14px; color: #ef4444;">
                        <strong>Previous Name:</strong> <strike>Dr. ${previousDoctorName}</strike>
                      </p>
                      <p style="margin: 0; font-size: 15px; color: #16a34a; font-weight: 700;">
                        <strong>New Name:</strong> Dr. ${newDoctorName}
                      </p>
                    </div>

                    <div style="margin-bottom: 14px; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0;">
                      <p style="margin: 0 0 6px 0; font-size: 13px; color: #64748b; font-weight: 600; text-transform: uppercase;">Permanent URL (Locked)</p>
                      <p style="margin: 0; font-size: 14px; color: #2563eb; font-weight: 600;">
                        <a href="${lockedUrl}" target="_blank" style="color: #2563eb; text-decoration: none;">${lockedUrl}</a>
                      </p>
                    </div>

                    <div>
                      <p style="margin: 0 0 6px 0; font-size: 13px; color: #475569;"><strong>BMDC Registration:</strong> ${bmdcReg}</p>
                      <p style="margin: 0 0 6px 0; font-size: 13px; color: #475569;"><strong>Specialty:</strong> ${docSpecialty}</p>
                      <p style="margin: 0 0 6px 0; font-size: 13px; color: #475569;"><strong>Doctor Email:</strong> ${docEmail}</p>
                      <p style="margin: 0; font-size: 13px; color: #475569;"><strong>Change Time:</strong> ${(/* @__PURE__ */ new Date()).toLocaleString("en-US", { timeZone: "Asia/Dhaka" })} BST</p>
                    </div>
                  </div>

                  <p style="color: #94a3b8; font-size: 12px; margin: 0; border-top: 1px solid #f1f5f9; padding-top: 16px;">
                    ChamberRx Automated Administrative Notification \u2022 Sent to chamberrx7@gmail.com
                  </p>
                </div>
              `
            });
          } catch (mailErr) {
            console.error("Transporter setup error for admin name change email:", mailErr);
          }
        }
      }
      if (shouldSendIndexingNotification && doctorData) {
        const permanentSlug = getDoctorPermanentSlugServer(doctorData);
        const urlToIndex = `https://chamberrx.org/${permanentSlug}`;
        const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
        const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
        if (clientEmail && clientEmail !== "undefined" && privateKey && privateKey !== "undefined") {
          try {
            const jwtClient = new import_googleapis.google.auth.JWT({
              email: clientEmail,
              key: privateKey,
              scopes: ["https://www.googleapis.com/auth/indexing"]
            });
            await jwtClient.authorize();
            await import_googleapis.google.indexing("v3").urlNotifications.publish({
              auth: jwtClient,
              requestBody: {
                url: urlToIndex,
                type: "URL_UPDATED"
              }
            });
            console.log(`[Google Indexing] Dispatched URL_UPDATED for ${urlToIndex} on Incomplete -> Indexing transition`);
          } catch (indexingErr) {
            console.warn("[Google Indexing] Could not notify Google Indexing API:", indexingErr);
          }
        }
        const host = process.env.SMTP_HOST;
        const port = Number(process.env.SMTP_PORT);
        const user = process.env.SMTP_USER;
        const pass = process.env.SMTP_PASS;
        const from = process.env.SMTP_FROM || user;
        if (user && pass) {
          try {
            const transporter = import_nodemailer.default.createTransport({
              host,
              port,
              secure: port === 465,
              auth: { user, pass }
            });
            await transporter.sendMail({
              from,
              to: "chamberrx7@gmail.com",
              subject: `[ChamberRx] URL Indexing Notification: Dr. ${docName} website state changed to Indexing`,
              html: `
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
                  <h2 style="color: #4f46e5; margin: 0 0 16px 0; font-size: 20px;">\u{1F680} URL Indexing Notification</h2>
                  <p style="color: #334155; font-size: 15px; line-height: 1.6; margin-bottom: 20px;">
                    Doctor <strong>Dr. ${docName}</strong> has updated their profile details and their website state has transitioned from <span style="background-color: #fef3c7; color: #92400e; padding: 2px 8px; border-radius: 6px; font-size: 12px; font-weight: 600;">Incomplete</span> to <span style="background-color: #e0e7ff; color: #3730a3; padding: 2px 8px; border-radius: 6px; font-size: 12px; font-weight: 600;">Indexing</span>.
                  </p>
                  <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; margin-bottom: 20px;">
                    <p style="margin: 0 0 10px 0; font-size: 14px; color: #475569;"><strong>Doctor:</strong> Dr. ${docName} (${updates.specialty || doctorData.specialty || "General Practitioner"})</p>
                    <p style="margin: 0 0 10px 0; font-size: 14px; color: #475569;"><strong>BMDC Reg:</strong> ${updates.bmdc || doctorData.bmdc || "N/A"}</p>
                    <p style="margin: 0 0 10px 0; font-size: 14px; color: #475569;"><strong>Canonical URL:</strong> <a href="${urlToIndex}" style="color: #4f46e5; font-weight: 600;">${urlToIndex}</a></p>
                    <p style="margin: 0 0 10px 0; font-size: 14px; color: #475569;"><strong>Action:</strong> Google Indexing API (<code>URL_UPDATED</code>) triggered</p>
                    <p style="margin: 0; font-size: 14px; color: #475569;"><strong>Timestamp:</strong> ${(/* @__PURE__ */ new Date()).toLocaleString("en-US", { timeZone: "Asia/Dhaka" })} BST</p>
                  </div>
                  <p style="color: #64748b; font-size: 12px; margin: 0; border-top: 1px solid #f1f5f9; padding-top: 16px;">
                    Automated Administrative Notification \u2022 Sent to chamberrx7@gmail.com
                  </p>
                </div>
              `
            });
          } catch (mailErr) {
            console.error("Transporter setup error for admin indexing email:", mailErr);
          }
        }
      }
      cachedDoctorsData = null;
      res.json({ success: true, indexingNotificationSent: shouldSendIndexingNotification });
    } catch (err) {
      console.error("Server exception updating doctor:", err);
      res.status(500).json({ error: err.message || "Failed to update doctor" });
    }
  });
  app.get("/api/doctors/:id/launch-validation", async (req, res) => {
    if (!supabase) {
      return res.status(503).json({ error: "Supabase not configured on server" });
    }
    try {
      const { id } = req.params;
      const { data: doctor, error } = await supabase.from("doctors").select("*").eq("id", id).single();
      if (error || !doctor) {
        return res.status(404).json({ error: "Doctor not found" });
      }
      const validation = validateDoctorLaunch(doctor);
      res.json({ success: true, validation });
    } catch (err) {
      res.status(500).json({ error: err.message || "Failed to validate launch" });
    }
  });
  app.post("/api/doctors/:id/launch", async (req, res) => {
    if (!supabase) {
      return res.status(503).json({ error: "Supabase not configured on server" });
    }
    try {
      const { id } = req.params;
      const { data: doctor, error: fetchErr } = await supabase.from("doctors").select("*").eq("id", id).single();
      if (fetchErr || !doctor) {
        return res.status(404).json({ error: "Doctor not found" });
      }
      const validation = validateDoctorLaunch(doctor);
      if (!validation.isLaunchReady) {
        return res.status(400).json({
          error: "Cannot launch website: essential setup requirements are incomplete.",
          validation
        });
      }
      const { error: updateErr } = await supabase.from("doctors").update({ webPageState: "Active" }).eq("id", id);
      if (updateErr) {
        return res.status(500).json({ error: updateErr.message });
      }
      cachedDoctorsData = null;
      res.json({ success: true, message: "Website launched successfully", webPageState: "Active" });
    } catch (err) {
      res.status(500).json({ error: err.message || "Failed to launch website" });
    }
  });
  app.delete("/api/doctors/:id", async (req, res) => {
    if (!supabase) {
      return res.status(503).json({ error: "Supabase not configured on server" });
    }
    try {
      const { id } = req.params;
      try {
        await supabase.from("appointments").delete().eq("doctor_id", id);
        await supabase.from("clinic_tv_state").delete().eq("doctor_id", id);
      } catch (subErr) {
        console.warn("Notice: related records cleanup warning:", subErr);
      }
      const { error } = await supabase.from("doctors").delete().eq("id", id);
      if (error) {
        console.error("Server error deleting doctor:", error);
        return res.status(500).json({ error: error.message });
      }
      cachedDoctorsData = null;
      res.json({ success: true });
    } catch (err) {
      console.error("Server exception deleting doctor:", err);
      res.status(500).json({ error: err.message || "Failed to delete doctor" });
    }
  });
  app.post("/api/test-reminder", async (req, res) => {
    try {
      if (!supabase) return res.status(503).json({ error: "No DB" });
      const { doctorId, phone, email } = req.body;
      if (!doctorId) return res.status(400).json({ error: "Doctor ID required" });
      const { data: doctor } = await supabase.from("doctors").select("*").eq("id", doctorId).single();
      if (!doctor) return res.status(404).json({ error: "Doctor not found" });
      let appt = {
        patient_name: "Test Patient",
        phone: phone || doctor.mobile || "01700000000",
        email: email || doctor.email || "test@example.com",
        appointment_date: (/* @__PURE__ */ new Date()).toLocaleDateString("en-CA"),
        appointment_time: "05:30 PM"
      };
      await sendReminderSms(appt, supabase, doctor);
      await sendReminderEmail(appt, supabase, doctor);
      res.json({ success: true, message: "Test reminder sent via SMS and Email" });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });
  app.post("/api/send-sms", async (req, res) => {
    try {
      const { phone, message } = req.body;
      if (!phone || !message) {
        return res.status(400).json({ error: "Phone and message are required" });
      }
      const url = "http://www.sylsms.net/api/smsapi";
      const data = new URLSearchParams();
      data.append("api_key", "nWwwn3rEzHfOd6dFsAEf");
      data.append("senderid", "DR. TAWHID");
      let number = phone.trim();
      if (number.startsWith("01")) {
        number = "88" + number;
      }
      data.append("number", number);
      data.append("message", message);
      fetch(url, {
        method: "POST",
        body: data
      }).then(async (fetchRes) => {
        const result = await fetchRes.text();
        try {
          const jsonResult = JSON.parse(result);
          if (jsonResult.response_code !== 202) {
            console.error("Generic SMS API fire-and-forget error response:", jsonResult);
          }
        } catch (parseError) {
        }
      }).catch((err) => console.error("Fire-and-forget SMS send error:", err));
      res.json({ success: true, result: "fire-and-forget-initiated" });
    } catch (err) {
      console.error("Error setting up generic send-sms:", err);
      res.status(500).json({ error: err.message || "Failed to initiate generic SMS" });
    }
  });
  app.get("/api/appointments", async (req, res) => {
    if (!supabase) {
      return res.status(503).json({ error: "Supabase not configured on server" });
    }
    try {
      const { doctorId, date } = req.query;
      let query = supabase.from("appointments").select("*").order("created_at", { ascending: false });
      if (doctorId) {
        query = query.eq("doctor_id", doctorId);
      }
      if (date) {
        query = query.eq("appointment_date", date);
      }
      if (!doctorId && !date) {
        query = query.limit(500);
      }
      const { data, error } = await query;
      if (error) {
        console.error("Server error fetching appointments:", error);
        return res.status(500).json({ error: error.message });
      }
      res.json(data || []);
    } catch (err) {
      console.error("Server exception fetching appointments:", err);
      res.status(500).json({ error: err.message || "Failed to fetch appointments" });
    }
  });
  app.get("/api/appointments/lookup", async (req, res) => {
    try {
      const phoneRaw = req.query.phone;
      const doctorId = req.query.doctorId;
      if (!phoneRaw || typeof phoneRaw !== "string") {
        return res.status(400).json({ error: "Mobile number is required" });
      }
      const digits = phoneRaw.replace(/\D/g, "");
      if (digits.length < 10 || digits.length > 13) {
        return res.status(400).json({ error: "Invalid mobile number. Please enter a valid 11-digit mobile number." });
      }
      let normalized11 = digits;
      if (digits.length === 10 && digits.startsWith("1")) {
        normalized11 = "0" + digits;
      } else if (digits.length === 13 && digits.startsWith("8801")) {
        normalized11 = digits.slice(2);
      } else if (digits.length === 12 && digits.startsWith("881")) {
        normalized11 = "0" + digits.slice(2);
      }
      if (!/^01[3-9]\d{8}$/.test(normalized11)) {
        return res.status(400).json({ error: "Invalid mobile number. Please check the digits and try again." });
      }
      const phoneCandidates = [
        normalized11,
        `+88${normalized11}`,
        `88${normalized11}`
      ];
      if (!supabase) {
        return res.status(503).json({ error: "Database not configured on server" });
      }
      const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Dhaka",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(/* @__PURE__ */ new Date());
      let query = supabase.from("appointments").select("id, patient_name, appointment_date, appointment_time, token_number, status, doctor_id, created_at").in("phone", phoneCandidates);
      if (doctorId) {
        query = query.eq("doctor_id", doctorId);
      }
      const { data: appointments, error: apptError } = await query;
      if (apptError) {
        console.error("Server error looking up appointments:", apptError);
        return res.status(500).json({ error: "Failed to look up appointments" });
      }
      let results = [];
      if (appointments && appointments.length > 0) {
        const upcomingAppointments = appointments.filter((appt) => {
          const isDateUpcoming = !appt.appointment_date || appt.appointment_date >= today;
          const isRemovedFromQueue = appt.cancellation_reason === "Removed from active queue" || appt.cancellation_reason === "Skipped in queue";
          const isUpcomingStatus = !isRemovedFromQueue && appt.status !== "cancelled" && appt.status !== "rejected" && appt.status !== "visited" && appt.status !== "completed" && appt.status !== "skipped";
          return isDateUpcoming && isUpcomingStatus;
        });
        upcomingAppointments.sort((a, b) => {
          if (a.appointment_date !== b.appointment_date) {
            return (a.appointment_date || "").localeCompare(b.appointment_date || "");
          }
          return (a.appointment_time || "").localeCompare(b.appointment_time || "");
        });
        const docIds = Array.from(new Set(upcomingAppointments.map((a) => a.doctor_id).filter(Boolean)));
        let doctorsMap = {};
        if (docIds.length > 0) {
          const { data: doctorsData } = await supabase.from("doctors").select('id, name, "clinicAddress"').in("id", docIds);
          if (doctorsData) {
            doctorsData.forEach((d) => {
              doctorsMap[d.id] = {
                name: d.name,
                clinicAddress: d.clinicAddress || ""
              };
            });
          }
        }
        results = upcomingAppointments.map((appt) => {
          const doc = doctorsMap[appt.doctor_id];
          let serialNum = appt.token_number;
          if (serialNum) {
            serialNum = serialNum.startsWith("#") ? serialNum : `#${serialNum.replace(/^T-/, "")}`;
          } else {
            serialNum = `#${appt.id.replace(/\D/g, "").slice(-4) || appt.id.slice(-4).toUpperCase()}`;
          }
          return {
            id: appt.id,
            patient_name: appt.patient_name,
            serial_number: serialNum,
            token_number: appt.token_number,
            appointment_date: appt.appointment_date,
            appointment_time: appt.appointment_time,
            status: appt.status,
            chamber_address: doc?.clinicAddress || "Clinic Chamber",
            doctor_name: doc?.name || "",
            doctor_id: appt.doctor_id
          };
        });
      }
      return res.json(results);
    } catch (err) {
      console.error("Server exception in appointment lookup:", err);
      return res.status(500).json({ error: "An unexpected error occurred while searching for appointments" });
    }
  });
  const slotLocks = /* @__PURE__ */ new Map();
  const sseClients = /* @__PURE__ */ new Map();
  function broadcastToDoctor(doctorId, eventData) {
    const payload = `data: ${JSON.stringify(eventData)}

`;
    for (const [connectionId, client] of sseClients.entries()) {
      if (!doctorId || !client.doctorId || client.doctorId === doctorId) {
        try {
          client.res.write(payload);
        } catch (err) {
          sseClients.delete(connectionId);
        }
      }
    }
  }
  setInterval(() => {
    const now = Date.now();
    for (const [key, lock] of slotLocks.entries()) {
      if (lock.expiresAt < now) {
        slotLocks.delete(key);
        broadcastToDoctor(lock.doctorId, {
          type: "slot_unlocked",
          doctorId: lock.doctorId,
          date: lock.date,
          slot: lock.slot
        });
      }
    }
  }, 5e3);
  app.get("/api/realtime/stream", (req, res) => {
    const doctorId = req.query.doctorId || "";
    const clientId = req.query.clientId || `client_${Math.random().toString(36).slice(2, 9)}`;
    const connectionId = `${clientId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    sseClients.set(connectionId, { res, doctorId, clientId });
    const now = Date.now();
    const currentLocks = Array.from(slotLocks.values()).filter((l) => (!doctorId || l.doctorId === doctorId) && l.expiresAt > now);
    res.write(`data: ${JSON.stringify({ type: "initial_locks", locks: currentLocks })}

`);
    const keepAliveTimer = setInterval(() => {
      try {
        res.write(": keepalive\n\n");
      } catch (e) {
        clearInterval(keepAliveTimer);
      }
    }, 2e4);
    req.on("close", () => {
      clearInterval(keepAliveTimer);
      sseClients.delete(connectionId);
      const hasOther = Array.from(sseClients.values()).some((c) => c.clientId === clientId);
      if (!hasOther) {
        for (const [key, lock] of slotLocks.entries()) {
          if (lock.clientId === clientId) {
            slotLocks.delete(key);
            broadcastToDoctor(lock.doctorId, {
              type: "slot_unlocked",
              doctorId: lock.doctorId,
              date: lock.date,
              slot: lock.slot
            });
          }
        }
      }
    });
  });
  app.get("/api/slots/locks", (req, res) => {
    const doctorId = req.query.doctorId;
    const date = req.query.date;
    const now = Date.now();
    let locks = Array.from(slotLocks.values()).filter((l) => l.expiresAt > now);
    if (doctorId) locks = locks.filter((l) => l.doctorId === doctorId);
    if (date) locks = locks.filter((l) => l.date === date);
    res.json({ locks });
  });
  app.post("/api/slots/lock", async (req, res) => {
    let body = req.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch (e) {
      }
    }
    const { doctorId, date, slot, clientId } = body || {};
    if (!doctorId || !date || !slot || !clientId) {
      return res.status(400).json({ success: false, error: "Missing required fields" });
    }
    if (supabase) {
      try {
        const { data: existingAppts } = await supabase.from("appointments").select("id, status").eq("doctor_id", doctorId).eq("appointment_date", date).eq("appointment_time", slot).neq("status", "cancelled").neq("status", "rejected");
        if (existingAppts && existingAppts.length > 0) {
          return res.status(409).json({ success: false, reason: "booked", message: "This slot has already been booked." });
        }
      } catch (err) {
        console.warn("Error checking booked status for slot lock:", err);
      }
    }
    const key = `${doctorId}:${date}:${slot}`;
    const now = Date.now();
    const existing = slotLocks.get(key);
    if (existing && existing.expiresAt > now && existing.clientId !== clientId) {
      return res.status(409).json({
        success: false,
        reason: "locked",
        message: "This time slot is currently selected by another patient."
      });
    }
    for (const [k, l] of slotLocks.entries()) {
      if (l.clientId === clientId && k !== key) {
        slotLocks.delete(k);
        broadcastToDoctor(l.doctorId, {
          type: "slot_unlocked",
          doctorId: l.doctorId,
          date: l.date,
          slot: l.slot
        });
      }
    }
    const lock = {
      id: key,
      doctorId,
      date,
      slot,
      clientId,
      lockedAt: now,
      expiresAt: now + 35e3
    };
    slotLocks.set(key, lock);
    broadcastToDoctor(doctorId, {
      type: "slot_locked",
      doctorId,
      date,
      slot,
      clientId
    });
    res.json({ success: true, lock });
  });
  app.post("/api/slots/unlock", (req, res) => {
    let body = req.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch (e) {
      }
    }
    const { doctorId, date, slot, clientId } = body || {};
    if (!doctorId || !date || !slot) {
      return res.status(400).json({ error: "Missing parameters" });
    }
    const key = `${doctorId}:${date}:${slot}`;
    const existing = slotLocks.get(key);
    if (existing && (!clientId || existing.clientId === clientId)) {
      slotLocks.delete(key);
      broadcastToDoctor(doctorId, {
        type: "slot_unlocked",
        doctorId,
        date,
        slot
      });
    }
    res.json({ success: true });
  });
  app.post("/api/slots/heartbeat", (req, res) => {
    let body = req.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch (e) {
      }
    }
    const { doctorId, date, slot, clientId } = body || {};
    if (!doctorId || !date || !slot || !clientId) {
      return res.status(400).json({ error: "Missing parameters" });
    }
    const key = `${doctorId}:${date}:${slot}`;
    const existing = slotLocks.get(key);
    if (existing && existing.clientId === clientId) {
      existing.expiresAt = Date.now() + 35e3;
      return res.json({ success: true, expiresAt: existing.expiresAt });
    }
    res.status(404).json({ success: false, message: "Lock not found or expired" });
  });
  async function sendSmsBalanceNotificationEmail(doctor, type) {
    console.log(`[Email Debug] Starting sendSmsBalanceNotificationEmail. Type: ${type}, Target: ${doctor.email}`);
    let targetEmail = doctor.email;
    if (!targetEmail) {
      console.log(`[Email Debug] Aborted: No doctor email found.`);
      return;
    }
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT) || 587;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (!host || !user || !pass) {
      console.log(`[Email Debug] Aborted: Missing SMTP config. Host: ${host}, User: ${user}, Pass: ${!!pass}`);
      return;
    }
    const from = process.env.SMTP_FROM || user;
    console.log(`[Email Debug] SMTP details - Host: ${host}:${port}, AuthUser: ${user}, From: ${from}`);
    const transporter = import_nodemailer.default.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass }
    });
    let subject = "";
    let text = "";
    let html = "";
    if (type === "low") {
      subject = "Low SMS Balance Alert";
      text = `Dear Dr. ${doctor.name || "Doctor"},

Your SMS credit balance is running low (10 credits remaining). Please refill your credits soon to avoid any interruption in sending SMS to your patients.

Thank you,
ChamberRX Team`;
      html = `<p>Dear Dr. ${doctor.name || "Doctor"},</p><p>Your SMS credit balance is running low (<strong>10 credits remaining</strong>). Please refill your credits soon to avoid any interruption in sending SMS to your patients.</p><p>Thank you,<br/>ChamberRX Team</p>`;
    } else if (type === "zero") {
      subject = "Zero SMS Balance Alert - Action Required";
      text = `Dear Dr. ${doctor.name || "Doctor"},

Your SMS credit balance has reached zero (0 credits remaining). Your patients will no longer receive SMS notifications upon bookings, reminders, visitation, cancellation and rejection.

Please refill your SMS credits immediately to restore this service.

Thank you,
ChamberRX Team`;
      html = `<p>Dear Dr. ${doctor.name || "Doctor"},</p><p>Your SMS credit balance has reached zero (<strong>0 credits remaining</strong>). <strong>Your patients will no longer receive SMS notifications upon bookings, reminders, visitation, cancellation and rejection.</strong></p><p>Please refill your SMS credits immediately to restore this service.</p><p>Thank you,<br/>ChamberRX Team</p>`;
    }
    try {
      console.log(`[Email Debug] Calling transporter.sendMail...`);
      const info = await transporter.sendMail({
        from,
        to: doctor.email,
        subject,
        text,
        html
      });
      console.log(`[Email Debug] Success! Sent ${type} SMS balance email to ${doctor.email}. MessageId: ${info.messageId}`);
      if (doctor.id) {
        const accepted = Array.isArray(info.accepted) && info.accepted.length > 0;
        recordCommunicationLog({
          doctorId: doctor.id,
          channel: "email",
          type: type === "low" ? "Low Credit Alert" : "Zero Credit Alert",
          recipient: doctor.email,
          status: accepted ? "Delivered" : "Failed",
          gatewayResponse: accepted ? "SMTP accepted" : "Recipient rejected by SMTP",
          credits: 0
        });
      }
    } catch (error) {
      console.error(`[Email Debug] CRITICAL ERROR sending ${type} SMS balance email:`, error);
      if (doctor.id) {
        recordCommunicationLog({
          doctorId: doctor.id,
          channel: "email",
          type: type === "low" ? "Low Credit Alert" : "Zero Credit Alert",
          recipient: doctor.email,
          status: "Failed",
          gatewayResponse: String(error?.message || "SMTP send failed").slice(0, 80),
          credits: 0
        });
      }
    }
  }
  async function deductSmsCreditsAndCheck(doctor, supabaseClient) {
    let currentCredits = doctor.smsCredits;
    if (currentCredits === void 0 || currentCredits === null) {
      currentCredits = 20;
    } else {
      currentCredits = Number(currentCredits);
    }
    if (currentCredits <= 0) {
      return false;
    }
    const newCredits = currentCredits - 1;
    const { error } = await supabaseClient.from("doctors").update({ smsCredits: newCredits }).eq("id", doctor.id);
    if (error) {
      console.error("Error updating SMS credits:", error);
    } else {
      doctor.smsCredits = newCredits;
      if (newCredits === 10) {
        await sendSmsBalanceNotificationEmail(doctor, "low");
      } else if (newCredits === 0) {
        await sendSmsBalanceNotificationEmail(doctor, "zero");
      }
    }
    return true;
  }
  async function sendConfirmationSms(appointment, supabaseClient, isManual = false) {
    if (!appointment.phone || !appointment.doctor_id) return;
    try {
      const { data: doctor, error } = await supabaseClient.from("doctors").select("*").eq("id", appointment.doctor_id).single();
      if (error || !doctor) {
        console.error("Could not fetch doctor for SMS:", error);
        return;
      }
      if (doctor.confirmationMode !== "automated" && !isManual) return;
      let parsedConfigs = null;
      let isDevSmsDisabled = false;
      try {
        if (process.env.NODE_ENV !== "production") {
          const { data: allDocs, error: allDocsError } = await supabaseClient.from("doctors").select("developerDisableSms, configs");
          if (allDocsError) {
            console.error("Error fetching all docs for SMS disable check:", allDocsError);
          }
          if (allDocs) {
            let globalDisable = false;
            for (const d of allDocs) {
              if (d.developerDisableSms) {
                globalDisable = true;
                break;
              }
              if (d.configs) {
                try {
                  const parsed2 = JSON.parse(d.configs);
                  if (Array.isArray(parsed2)) {
                    if (parsed2.some((t) => t.id === "developer-settings" && t.developerDisableSms)) {
                      globalDisable = true;
                      break;
                    }
                  } else if (parsed2 && parsed2.developerDisableSms) {
                    globalDisable = true;
                    break;
                  }
                } catch (e) {
                }
              }
            }
            if (globalDisable) {
              console.log("SMS sending is globally disabled by a developer testing setting.");
              return;
            }
          }
        }
        if (doctor.configs) {
          parsedConfigs = JSON.parse(doctor.configs);
          if (Array.isArray(parsedConfigs)) {
            const devSettings = parsedConfigs.find((t) => t.id === "developer-settings");
            if (devSettings) isDevSmsDisabled = !!devSettings.developerDisableSms;
          } else if (parsedConfigs) {
            isDevSmsDisabled = !!parsedConfigs.developerDisableSms;
          }
        }
      } catch (e) {
      }
      if (doctor.developerDisableSms || isDevSmsDisabled) {
        console.log("SMS sending is disabled by developer testing plan.");
        return;
      }
      const patientName = appointment.patient_name || "Patient";
      const doctorNameEn = doctor.name || "Doctor";
      const doctorNameBn = doctor.plan?.toLowerCase() === "pro" && doctor.nameBn ? doctor.nameBn : doctorNameEn;
      const chamberAddressEn = doctor.clinicAddress || doctor.location || "Chamber";
      const chamberAddressBn = doctor.plan?.toLowerCase() === "pro" && doctor.clinicAddressBn ? doctor.clinicAddressBn : chamberAddressEn;
      const specialtyEn = doctor.specialty || "Doctor";
      const date = appointment.appointment_date || "";
      const time = appointment.appointment_time || "";
      const bnNumbers = ["\u09E6", "\u09E7", "\u09E8", "\u09E9", "\u09EA", "\u09EB", "\u09EC", "\u09ED", "\u09EE", "\u09EF"];
      const translateToBn = (str) => {
        if (!str) return "";
        let converted = str.replace(/[0-9]/g, (match) => bnNumbers[Number(match)]);
        converted = converted.replace(/AM/gi, "\u098F\u098F\u09AE").replace(/PM/gi, "\u09AA\u09BF\u098F\u09AE");
        return converted;
      };
      const dateBn = translateToBn(date);
      const timeBn = translateToBn(time);
      const mapEn = doctor.googleMapsUrl ? `
Map: ${doctor.googleMapsUrl}` : "";
      const mapBn = doctor.googleMapsUrl ? `
\u09AE\u09CD\u09AF\u09BE\u09AA: ${doctor.googleMapsUrl}` : "";
      const showToken = doctor.plan?.toLowerCase() === "pro" && doctor.tokenSystemEnabled && appointment.token_number;
      const tokenEn = showToken ? `
Token: ${appointment.token_number}` : "";
      const tokenBn = showToken ? `
\u099F\u09CB\u0995\u09C7\u09A8: ${translateToBn(String(appointment.token_number))}` : "";
      const message = `Appointment Confirmed!
Dear ${patientName},
Your appointment with ${specialtyEn}, ${doctorNameEn} is confirmed.

Date: ${date}
Time: ${time}${tokenEn}
Location: ${chamberAddressEn}${mapEn}
--
\u09AA\u09CD\u09B0\u09BF\u09DF ${patientName},
\u0986\u09AA\u09A8\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09AA\u09DF\u09C7\u09A8\u09CD\u099F\u09AE\u09C7\u09A8\u09CD\u099F\u099F\u09BF ${doctorNameBn}-\u098F\u09B0 \u09B8\u09BE\u09A5\u09C7 \u09A8\u09BF\u09B6\u09CD\u099A\u09BF\u09A4 \u0995\u09B0\u09BE \u09B9\u09DF\u09C7\u099B\u09C7\u0964

\u09A4\u09BE\u09B0\u09BF\u0996: ${dateBn}
\u09B8\u09AE\u09DF: ${timeBn}${tokenBn}
\u09B8\u09CD\u09A5\u09BE\u09A8: ${chamberAddressBn}${mapBn}

Thank you / \u09A7\u09A8\u09CD\u09AF\u09AC\u09BE\u09A6`;
      const canSendSms = await deductSmsCreditsAndCheck(doctor, supabaseClient);
      if (!canSendSms) {
        console.log(`Doctor ${doctor?.id} has insufficient SMS credits. Skipping SMS.`);
        recordCommunicationLog({
          doctorId: doctor.id,
          appointmentId: appointment.id,
          channel: "sms",
          type: "Appointment Confirmation",
          recipient: appointment.phone,
          status: "Failed",
          gatewayResponse: "Insufficient SMS credits",
          credits: 0
        });
        return;
      }
      const url = "http://www.sylsms.net/api/smsapi";
      const data = new URLSearchParams();
      data.append("api_key", "nWwwn3rEzHfOd6dFsAEf");
      data.append("senderid", "DR. TAWHID");
      let number = appointment.phone.trim();
      if (number.startsWith("01")) {
        number = "88" + number;
      }
      data.append("number", number);
      data.append("message", message);
      const res = await fetch(url, {
        method: "POST",
        body: data
      });
      const result = await res.text();
      const parsed = parseSmsGatewayResult(result);
      recordCommunicationLog({
        doctorId: doctor.id,
        appointmentId: appointment.id,
        channel: "sms",
        type: "Appointment Confirmation",
        recipient: appointment.phone,
        status: parsed.accepted ? "Pending" : "Failed",
        gatewayResponse: parsed.summary,
        credits: 1
      });
      if (!parsed.accepted) {
        console.error("SMS send failed with response:", parsed.summary);
      }
    } catch (err) {
      console.error("Error sending SMS:", err);
      if (appointment?.doctor_id) {
        recordCommunicationLog({
          doctorId: appointment.doctor_id,
          appointmentId: appointment.id,
          channel: "sms",
          type: "Appointment Confirmation",
          recipient: appointment.phone,
          status: "Failed",
          gatewayResponse: String(err?.message || "Gateway request failed").slice(0, 80),
          credits: 0
        });
      }
    }
  }
  async function sendConfirmationEmail(appointment, supabaseClient, isManual = false) {
    if (!appointment.email || !appointment.doctor_id) return;
    try {
      const { data: doctor, error } = await supabaseClient.from("doctors").select("*").eq("id", appointment.doctor_id).single();
      if (error || !doctor) return;
      if (doctor.confirmationMode !== "automated" && !isManual) return;
      let parsedConfigs = null;
      let isDevEmailDisabled = false;
      try {
        if (process.env.NODE_ENV !== "production") {
          const { data: allDocs, error: allDocsError } = await supabaseClient.from("doctors").select("developerDisableSms, configs");
          if (allDocs) {
            let globalDisable = false;
            for (const d of allDocs) {
              if (d.developerDisableSms) {
                globalDisable = true;
                break;
              }
              if (d.configs) {
                try {
                  const parsed = JSON.parse(d.configs);
                  if (Array.isArray(parsed)) {
                    if (parsed.some((t) => t.id === "developer-settings" && t.developerDisableSms)) {
                      globalDisable = true;
                      break;
                    }
                  } else if (parsed && parsed.developerDisableSms) {
                    globalDisable = true;
                    break;
                  }
                } catch (e) {
                }
              }
            }
            if (globalDisable) return;
          }
        }
        if (doctor.configs) {
          parsedConfigs = JSON.parse(doctor.configs);
          if (Array.isArray(parsedConfigs)) {
            const devSettings = parsedConfigs.find((t) => t.id === "developer-settings");
            if (devSettings) isDevEmailDisabled = !!devSettings.developerDisableSms;
          } else if (parsedConfigs) {
            isDevEmailDisabled = !!parsedConfigs.developerDisableSms;
          }
        }
      } catch (e) {
      }
      if (doctor.developerDisableSms || isDevEmailDisabled) return;
      const host = process.env.SMTP_HOST;
      const port = Number(process.env.SMTP_PORT);
      const user = process.env.SMTP_USER;
      const pass = process.env.SMTP_PASS;
      const from = process.env.SMTP_FROM || user;
      if (!user || !pass) return;
      const transporter = import_nodemailer.default.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass }
      });
      const patientName = appointment.patient_name || "Patient";
      const doctorNameEn = doctor.name || "Doctor";
      const doctorNameBn = doctor.plan?.toLowerCase() === "pro" && doctor.nameBn ? doctor.nameBn : doctorNameEn;
      const chamberAddressEn = doctor.clinicAddress || doctor.location || "Chamber";
      const chamberAddressBn = doctor.plan?.toLowerCase() === "pro" && doctor.clinicAddressBn ? doctor.clinicAddressBn : chamberAddressEn;
      const specialtyEn = doctor.specialty || "Doctor";
      const date = appointment.appointment_date || "";
      const time = appointment.appointment_time || "";
      const bnNumbers = ["\u09E6", "\u09E7", "\u09E8", "\u09E9", "\u09EA", "\u09EB", "\u09EC", "\u09ED", "\u09EE", "\u09EF"];
      const translateToBn = (str) => {
        if (!str) return "";
        let converted = str.replace(/[0-9]/g, (match) => bnNumbers[Number(match)]);
        converted = converted.replace(/AM/gi, "\u098F\u098F\u09AE").replace(/PM/gi, "\u09AA\u09BF\u098F\u09AE");
        return converted;
      };
      const dateBn = translateToBn(date);
      const timeBn = translateToBn(time);
      const subject = `Appointment Confirmation - ${doctorNameEn}`;
      const showToken = doctor.plan?.toLowerCase() === "pro" && doctor.tokenSystemEnabled && appointment.token_number;
      const tokenHtmlEn = showToken ? `<p style="margin: 5px 0;"><strong>Token:</strong> ${appointment.token_number}</p>` : "";
      const tokenHtmlBn = showToken ? `<p style="margin: 5px 0;"><strong>\u099F\u09CB\u0995\u09C7\u09A8:</strong> ${translateToBn(String(appointment.token_number))}</p>` : "";
      const mapHtmlEn = doctor.googleMapsUrl ? `<p style="margin: 10px 0 5px 0;"><strong>Map:</strong> <a href="${doctor.googleMapsUrl}" target="_blank" style="color: #2563eb; text-decoration: none;">View on Google Maps</a></p>` : "";
      const mapHtmlBn = doctor.googleMapsUrl ? `<p style="margin: 10px 0 5px 0;"><strong>\u09AE\u09CD\u09AF\u09BE\u09AA:</strong> <a href="${doctor.googleMapsUrl}" target="_blank" style="color: #2563eb; text-decoration: none;">\u0997\u09C1\u0997\u09B2 \u09AE\u09CD\u09AF\u09BE\u09AA\u09C7 \u09A6\u09C7\u0996\u09C1\u09A8</a></p>` : "";
      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2563eb;">Appointment Confirmed</h2>
          <p>Dear <strong>${patientName}</strong>,</p>
          <p>Your appointment with <strong>${specialtyEn}, ${doctorNameEn}</strong> is confirmed.</p>
          <div style="background-color: #f3f4f6; padding: 15px; border-radius: 8px; margin: 15px 0;">
            <p style="margin: 5px 0;"><strong>Date:</strong> ${date}</p>
            <p style="margin: 5px 0;"><strong>Time:</strong> ${time}</p>
            ${tokenHtmlEn}
            <p style="margin: 5px 0;"><strong>Location:</strong> ${chamberAddressEn}</p>
            ${mapHtmlEn}
          </div>
          <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
          <p>\u09AA\u09CD\u09B0\u09BF\u09DF <strong>${patientName}</strong>,</p>
          <p>\u0986\u09AA\u09A8\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09AA\u09DF\u09C7\u09A8\u09CD\u099F\u09AE\u09C7\u09A8\u09CD\u099F\u099F\u09BF <strong>${doctorNameBn}</strong>-\u098F\u09B0 \u09B8\u09BE\u09A5\u09C7 \u09A8\u09BF\u09B6\u09CD\u099A\u09BF\u09A4 \u0995\u09B0\u09BE \u09B9\u09DF\u09C7\u099B\u09C7\u0964</p>
          <div style="background-color: #f3f4f6; padding: 15px; border-radius: 8px; margin: 15px 0;">
            <p style="margin: 5px 0;"><strong>\u09A4\u09BE\u09B0\u09BF\u0996:</strong> ${dateBn}</p>
            <p style="margin: 5px 0;"><strong>\u09B8\u09AE\u09DF:</strong> ${timeBn}</p>
            ${tokenHtmlBn}
            <p style="margin: 5px 0;"><strong>\u09B8\u09CD\u09A5\u09BE\u09A8:</strong> ${chamberAddressBn}</p>
            ${mapHtmlBn}
          </div>
          <p style="color: #6b7280; font-size: 12px; margin-top: 20px;">Thank you / \u09A7\u09A8\u09CD\u09AF\u09AC\u09BE\u09A6</p>
        </div>
      `;
      const info = await transporter.sendMail({
        from,
        to: appointment.email,
        subject,
        html
      });
      const accepted = Array.isArray(info.accepted) && info.accepted.length > 0;
      recordCommunicationLog({
        doctorId: doctor.id,
        appointmentId: appointment.id,
        channel: "email",
        type: "Appointment Confirmation",
        recipient: appointment.email,
        status: accepted ? "Delivered" : "Failed",
        gatewayResponse: accepted ? "SMTP accepted" : "Recipient rejected by SMTP",
        credits: 0
      });
    } catch (err) {
      console.error("Error sending email:", err);
      if (appointment?.doctor_id) {
        recordCommunicationLog({
          doctorId: appointment.doctor_id,
          appointmentId: appointment.id,
          channel: "email",
          type: "Appointment Confirmation",
          recipient: appointment.email,
          status: "Failed",
          gatewayResponse: String(err?.message || "SMTP send failed").slice(0, 80),
          credits: 0
        });
      }
    }
  }
  async function sendDoctorNotificationEmail(appointment, supabaseClient) {
    if (!appointment.doctor_id) return;
    try {
      const { data: doctor, error } = await supabaseClient.from("doctors").select("*").eq("id", appointment.doctor_id).single();
      if (error || !doctor) return;
      if (!doctor.email) return;
      let parsedConfigs = null;
      let isDevEmailDisabled = false;
      try {
        if (process.env.NODE_ENV !== "production") {
          const { data: allDocs } = await supabaseClient.from("doctors").select("developerDisableSms, configs");
          if (allDocs) {
            let globalDisable = false;
            for (const d of allDocs) {
              if (d.developerDisableSms) {
                globalDisable = true;
                break;
              }
              if (d.configs) {
                try {
                  const parsed = JSON.parse(d.configs);
                  if (Array.isArray(parsed)) {
                    if (parsed.some((t) => t.id === "developer-settings" && t.developerDisableSms)) {
                      globalDisable = true;
                      break;
                    }
                  } else if (parsed && parsed.developerDisableSms) {
                    globalDisable = true;
                    break;
                  }
                } catch (e) {
                }
              }
            }
            if (globalDisable) return;
          }
        }
        if (doctor.configs) {
          parsedConfigs = JSON.parse(doctor.configs);
          if (Array.isArray(parsedConfigs)) {
            const devSettings = parsedConfigs.find((t) => t.id === "developer-settings");
            if (devSettings) isDevEmailDisabled = !!devSettings.developerDisableSms;
          } else if (parsedConfigs) {
            isDevEmailDisabled = !!parsedConfigs.developerDisableSms;
          }
        }
      } catch (e) {
      }
      let notificationEmail = doctor.email;
      let notificationsEnabled = true;
      if (Array.isArray(parsedConfigs)) {
        const notifSettings = parsedConfigs.find((t) => t.id === "notification-settings");
        if (notifSettings) {
          if (notifSettings.enabled === false) notificationsEnabled = false;
          if (notifSettings.email) notificationEmail = notifSettings.email;
        }
      }
      if (!notificationsEnabled) return;
      if (doctor.developerDisableSms || isDevEmailDisabled) return;
      const host = process.env.SMTP_HOST;
      const port = Number(process.env.SMTP_PORT);
      const user = process.env.SMTP_USER;
      const pass = process.env.SMTP_PASS;
      const from = process.env.SMTP_FROM || user;
      if (!user || !pass) return;
      const transporter = import_nodemailer.default.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass }
      });
      const patientName = appointment.patient_name || "Patient";
      const doctorNameEn = doctor.name || "Doctor";
      const date = appointment.appointment_date || "";
      const time = appointment.appointment_time || "";
      const phone = appointment.phone || "";
      const email = appointment.email || "";
      let ageStr = "";
      const rawYears = appointment.age_years !== void 0 && appointment.age_years !== null ? String(appointment.age_years).trim() : "";
      const rawMonths = appointment.age_months !== void 0 && appointment.age_months !== null ? String(appointment.age_months).trim() : "";
      const rawAge = appointment.age !== void 0 && appointment.age !== null ? String(appointment.age).trim() : "";
      if (rawYears !== "" || rawMonths !== "") {
        const parts = [];
        if (rawYears !== "" && (rawYears !== "0" || rawMonths === "")) {
          parts.push(`${rawYears} ${rawYears === "1" ? "Year" : "Years"}`);
        }
        if (rawMonths !== "" && rawMonths !== "0") {
          parts.push(`${rawMonths} ${rawMonths === "1" ? "Month" : "Months"}`);
        }
        ageStr = parts.join(" ");
      } else if (rawAge !== "") {
        ageStr = rawAge.toLowerCase().includes("year") || rawAge.toLowerCase().includes("month") ? rawAge : `${rawAge} Years`;
      }
      const genderStr = appointment.gender !== void 0 && appointment.gender !== null && String(appointment.gender).trim() !== "" ? String(appointment.gender).trim() : "";
      const isAuto = doctor.confirmationMode === "automated";
      const subject = isAuto ? `New Appointment Booked - ${patientName}` : `New Appointment Request - ${patientName}`;
      const showToken = doctor.plan?.toLowerCase() === "pro" && doctor.tokenSystemEnabled && appointment.token_number;
      const tokenHtmlEn = showToken ? `<p style="margin: 5px 0;"><strong>Token:</strong> ${appointment.token_number}</p>` : "";
      const statusText = isAuto ? "A new appointment has been booked at your website." : "You have a new appointment request that requires confirmation.";
      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2563eb;">${isAuto ? "New Appointment Booked" : "New Appointment Request"}</h2>
          <p>Dear <strong>Dr. ${doctorNameEn}</strong>,</p>
          <p>${statusText}</p>
          <div style="background-color: #f3f4f6; padding: 15px; border-radius: 8px; margin: 15px 0;">
            <p style="margin: 5px 0;"><strong>Patient Name:</strong> ${patientName}</p>
            ${ageStr ? `<p style="margin: 5px 0;"><strong>Age:</strong> ${ageStr}</p>` : ""}
            ${genderStr ? `<p style="margin: 5px 0;"><strong>Gender:</strong> ${genderStr}</p>` : ""}
            <p style="margin: 5px 0;"><strong>Phone:</strong> ${phone}</p>
            ${email ? `<p style="margin: 5px 0;"><strong>Email:</strong> ${email}</p>` : ""}
            <p style="margin: 5px 0;"><strong>Date:</strong> ${date}</p>
            <p style="margin: 5px 0;"><strong>Time:</strong> ${time}</p>
            ${tokenHtmlEn}
          </div>
          <p style="color: #6b7280; font-size: 12px; margin-top: 20px;">Powered by ChamberRx</p>
        </div>
      `;
      const text = `Dear Dr. ${doctorNameEn},

${statusText}

Patient Name: ${patientName}${ageStr ? `
Age: ${ageStr}` : ""}${genderStr ? `
Gender: ${genderStr}` : ""}
Phone: ${phone}${email ? `
Email: ${email}` : ""}
Date: ${date}
Time: ${time}${showToken ? `
Token: ${appointment.token_number}` : ""}

Powered by ChamberRx`;
      const info = await transporter.sendMail({
        from,
        to: notificationEmail,
        subject,
        text,
        html
      });
      const accepted = Array.isArray(info.accepted) && info.accepted.length > 0;
      recordCommunicationLog({
        doctorId: doctor.id,
        appointmentId: appointment.id,
        channel: "email",
        type: "Doctor Booking Alert",
        recipient: notificationEmail,
        status: accepted ? "Delivered" : "Failed",
        gatewayResponse: accepted ? "SMTP accepted" : "Recipient rejected by SMTP",
        credits: 0
      });
    } catch (err) {
      console.error("Error sending doctor notification email:", err);
      if (appointment?.doctor_id) {
        recordCommunicationLog({
          doctorId: appointment.doctor_id,
          appointmentId: appointment.id,
          channel: "email",
          type: "Doctor Booking Alert",
          recipient: appointment.email || "Doctor Email",
          status: "Failed",
          gatewayResponse: String(err?.message || "SMTP send failed").slice(0, 80),
          credits: 0
        });
      }
    }
  }
  async function sendCancellationSms(appointment, supabaseClient) {
    if (!appointment.phone || !appointment.doctor_id) return;
    try {
      const { data: doctor, error } = await supabaseClient.from("doctors").select("*").eq("id", appointment.doctor_id).single();
      if (error || !doctor) return;
      let parsedConfigs = null;
      let isDevSmsDisabled = false;
      try {
        if (process.env.NODE_ENV !== "production") {
          const { data: allDocs } = await supabaseClient.from("doctors").select("developerDisableSms, configs");
          if (allDocs) {
            let globalDisable = false;
            for (const d of allDocs) {
              if (d.developerDisableSms) {
                globalDisable = true;
                break;
              }
              if (d.configs) {
                try {
                  const parsed2 = JSON.parse(d.configs);
                  if (Array.isArray(parsed2)) {
                    if (parsed2.some((t) => t.id === "developer-settings" && t.developerDisableSms)) {
                      globalDisable = true;
                      break;
                    }
                  } else if (parsed2 && parsed2.developerDisableSms) {
                    globalDisable = true;
                    break;
                  }
                } catch (e) {
                }
              }
            }
            if (globalDisable) return;
          }
        }
        if (doctor.configs) {
          parsedConfigs = JSON.parse(doctor.configs);
          if (Array.isArray(parsedConfigs)) {
            const devSettings = parsedConfigs.find((t) => t.id === "developer-settings");
            if (devSettings) isDevSmsDisabled = !!devSettings.developerDisableSms;
          } else if (parsedConfigs) {
            isDevSmsDisabled = !!parsedConfigs.developerDisableSms;
          }
        }
      } catch (e) {
      }
      if (doctor.developerDisableSms || isDevSmsDisabled) return;
      const patientName = appointment.patient_name || "Patient";
      const doctorNameEn = doctor.name || "Doctor";
      const doctorNameBn = doctor.plan?.toLowerCase() === "pro" && doctor.nameBn ? doctor.nameBn : doctorNameEn;
      const specialtyEn = doctor.specialty || "Doctor";
      const date = appointment.appointment_date || "";
      const time = appointment.appointment_time || "";
      const bnNumbers = ["\u09E6", "\u09E7", "\u09E8", "\u09E9", "\u09EA", "\u09EB", "\u09EC", "\u09ED", "\u09EE", "\u09EF"];
      const translateToBn = (str) => {
        if (!str) return "";
        let converted = str.replace(/[0-9]/g, (match) => bnNumbers[Number(match)]);
        converted = converted.replace(/AM/gi, "\u098F\u098F\u09AE").replace(/PM/gi, "\u09AA\u09BF\u098F\u09AE");
        return converted;
      };
      const dateBn = translateToBn(date);
      const timeBn = translateToBn(time);
      const message = `Appointment Cancelled
Dear ${patientName},
Your appointment with ${specialtyEn}, ${doctorNameEn} on ${date} at ${time} has been cancelled.
--
\u09AA\u09CD\u09B0\u09BF\u09DF ${patientName},
${doctorNameBn}-\u098F\u09B0 \u09B8\u09BE\u09A5\u09C7 ${dateBn} \u09A4\u09BE\u09B0\u09BF\u0996\u09C7 ${timeBn} \u098F\u09B0 \u0986\u09AA\u09A8\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09AA\u09DF\u09C7\u09A8\u09CD\u099F\u09AE\u09C7\u09A8\u09CD\u099F\u099F\u09BF \u09AC\u09BE\u09A4\u09BF\u09B2 \u0995\u09B0\u09BE \u09B9\u09DF\u09C7\u099B\u09C7\u0964`;
      const canSendSms = await deductSmsCreditsAndCheck(doctor, supabaseClient);
      if (!canSendSms) {
        console.log(`Doctor ${doctor?.id} has insufficient SMS credits. Skipping SMS.`);
        recordCommunicationLog({
          doctorId: doctor.id,
          appointmentId: appointment.id,
          channel: "sms",
          type: "Appointment Cancellation",
          recipient: appointment.phone,
          status: "Failed",
          gatewayResponse: "Insufficient SMS credits",
          credits: 0
        });
        return;
      }
      const url = "http://www.sylsms.net/api/smsapi";
      const data = new URLSearchParams();
      data.append("api_key", "nWwwn3rEzHfOd6dFsAEf");
      data.append("senderid", "DR. TAWHID");
      let number = appointment.phone.trim();
      if (number.startsWith("01")) {
        number = "88" + number;
      }
      data.append("number", number);
      data.append("message", message);
      const res = await fetch(url, { method: "POST", body: data });
      const result = await res.text();
      const parsed = parseSmsGatewayResult(result);
      recordCommunicationLog({
        doctorId: doctor.id,
        appointmentId: appointment.id,
        channel: "sms",
        type: "Appointment Cancellation",
        recipient: appointment.phone,
        status: parsed.accepted ? "Pending" : "Failed",
        gatewayResponse: parsed.summary,
        credits: 1
      });
      if (!parsed.accepted) {
        console.error("Cancellation SMS send failed:", parsed.summary);
      }
    } catch (err) {
      console.error("Error sending cancellation SMS:", err);
      if (appointment?.doctor_id) {
        recordCommunicationLog({
          doctorId: appointment.doctor_id,
          appointmentId: appointment.id,
          channel: "sms",
          type: "Appointment Cancellation",
          recipient: appointment.phone,
          status: "Failed",
          gatewayResponse: String(err?.message || "Gateway request failed").slice(0, 80),
          credits: 0
        });
      }
    }
  }
  async function sendCancellationEmail(appointment, supabaseClient) {
    if (!appointment.email || !appointment.doctor_id) return;
    try {
      const { data: doctor, error } = await supabaseClient.from("doctors").select("*").eq("id", appointment.doctor_id).single();
      if (error || !doctor) return;
      let parsedConfigs = null;
      let isDevEmailDisabled = false;
      try {
        if (process.env.NODE_ENV !== "production") {
          const { data: allDocs } = await supabaseClient.from("doctors").select("developerDisableSms, configs");
          if (allDocs) {
            let globalDisable = false;
            for (const d of allDocs) {
              if (d.developerDisableSms) {
                globalDisable = true;
                break;
              }
              if (d.configs) {
                try {
                  const parsed = JSON.parse(d.configs);
                  if (Array.isArray(parsed)) {
                    if (parsed.some((t) => t.id === "developer-settings" && t.developerDisableSms)) {
                      globalDisable = true;
                      break;
                    }
                  } else if (parsed && parsed.developerDisableSms) {
                    globalDisable = true;
                    break;
                  }
                } catch (e) {
                }
              }
            }
            if (globalDisable) return;
          }
        }
        if (doctor.configs) {
          parsedConfigs = JSON.parse(doctor.configs);
          if (Array.isArray(parsedConfigs)) {
            const devSettings = parsedConfigs.find((t) => t.id === "developer-settings");
            if (devSettings) isDevEmailDisabled = !!devSettings.developerDisableSms;
          } else if (parsedConfigs) {
            isDevEmailDisabled = !!parsedConfigs.developerDisableSms;
          }
        }
      } catch (e) {
      }
      if (doctor.developerDisableSms || isDevEmailDisabled) return;
      const host = process.env.SMTP_HOST;
      const port = Number(process.env.SMTP_PORT);
      const user = process.env.SMTP_USER;
      const pass = process.env.SMTP_PASS;
      const from = process.env.SMTP_FROM || user;
      if (!user || !pass) return;
      const transporter = import_nodemailer.default.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass }
      });
      const patientName = appointment.patient_name || "Patient";
      const doctorNameEn = doctor.name || "Doctor";
      const doctorNameBn = doctor.plan?.toLowerCase() === "pro" && doctor.nameBn ? doctor.nameBn : doctorNameEn;
      const specialtyEn = doctor.specialty || "Doctor";
      const date = appointment.appointment_date || "";
      const time = appointment.appointment_time || "";
      const bnNumbers = ["\u09E6", "\u09E7", "\u09E8", "\u09E9", "\u09EA", "\u09EB", "\u09EC", "\u09ED", "\u09EE", "\u09EF"];
      const translateToBn = (str) => {
        if (!str) return "";
        let converted = str.replace(/[0-9]/g, (match) => bnNumbers[Number(match)]);
        converted = converted.replace(/AM/gi, "\u098F\u098F\u09AE").replace(/PM/gi, "\u09AA\u09BF\u098F\u09AE");
        return converted;
      };
      const dateBn = translateToBn(date);
      const timeBn = translateToBn(time);
      const subject = `Appointment Cancelled - ${doctorNameEn}`;
      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #ef4444;">Appointment Cancelled</h2>
          <p>Dear <strong>${patientName}</strong>,</p>
          <p>Your appointment with <strong>${specialtyEn}, ${doctorNameEn}</strong> on <strong>${date}</strong> at <strong>${time}</strong> has been cancelled.</p>
          <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
          <p>\u09AA\u09CD\u09B0\u09BF\u09DF <strong>${patientName}</strong>,</p>
          <p><strong>${doctorNameBn}</strong>-\u098F\u09B0 \u09B8\u09BE\u09A5\u09C7 <strong>${dateBn}</strong> \u09A4\u09BE\u09B0\u09BF\u0996\u09C7 <strong>${timeBn}</strong> \u098F\u09B0 \u0986\u09AA\u09A8\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09AA\u09DF\u09C7\u09A8\u09CD\u099F\u09AE\u09C7\u09A8\u09CD\u099F\u099F\u09BF \u09AC\u09BE\u09A4\u09BF\u09B2 \u0995\u09B0\u09BE \u09B9\u09DF\u09C7\u099B\u09C7\u0964</p>
          <p style="color: #6b7280; font-size: 12px; margin-top: 20px;">Thank you / \u09A7\u09A8\u09CD\u09AF\u09AC\u09BE\u09A6</p>
        </div>
      `;
      const info = await transporter.sendMail({
        from,
        to: appointment.email,
        subject,
        html
      });
      const accepted = Array.isArray(info.accepted) && info.accepted.length > 0;
      recordCommunicationLog({
        doctorId: doctor.id,
        appointmentId: appointment.id,
        channel: "email",
        type: "Appointment Cancellation",
        recipient: appointment.email,
        status: accepted ? "Delivered" : "Failed",
        gatewayResponse: accepted ? "SMTP accepted" : "Recipient rejected by SMTP",
        credits: 0
      });
    } catch (err) {
      console.error("Error sending cancellation email:", err);
      if (appointment?.doctor_id) {
        recordCommunicationLog({
          doctorId: appointment.doctor_id,
          appointmentId: appointment.id,
          channel: "email",
          type: "Appointment Cancellation",
          recipient: appointment.email,
          status: "Failed",
          gatewayResponse: String(err?.message || "SMTP send failed").slice(0, 80),
          credits: 0
        });
      }
    }
  }
  async function sendRejectionSms(appointment, supabaseClient) {
    if (!appointment.phone || !appointment.doctor_id) {
      console.log("Rejection SMS skipped: No phone or doctor_id provided.");
      return;
    }
    try {
      const { data: doctor, error } = await supabaseClient.from("doctors").select("*").eq("id", appointment.doctor_id).single();
      if (error || !doctor) return;
      let parsedConfigs = null;
      let isDevSmsDisabled = false;
      try {
        if (doctor.configs) {
          parsedConfigs = JSON.parse(doctor.configs);
          if (Array.isArray(parsedConfigs)) {
            const devSettings = parsedConfigs.find((t) => t.id === "developer-settings");
            if (devSettings) isDevSmsDisabled = !!devSettings.developerDisableSms;
          } else if (parsedConfigs) {
            isDevSmsDisabled = !!parsedConfigs.developerDisableSms;
          }
        }
      } catch (e) {
      }
      if (doctor.developerDisableSms || isDevSmsDisabled) {
        console.log("Rejection SMS skipped due to doctor developer disable setting.");
        return;
      }
      console.log("Sending Rejection SMS via external API...");
      const patientName = appointment.patient_name || "Patient";
      const doctorNameEn = doctor.name || "Doctor";
      const doctorNameBn = doctor.plan?.toLowerCase() === "pro" && doctor.nameBn ? doctor.nameBn : doctorNameEn;
      const specialtyEn = doctor.specialty || "Doctor";
      const date = appointment.appointment_date || "";
      const time = appointment.appointment_time || "";
      const bnNumbers = ["\u09E6", "\u09E7", "\u09E8", "\u09E9", "\u09EA", "\u09EB", "\u09EC", "\u09ED", "\u09EE", "\u09EF"];
      const translateToBn = (str) => {
        if (!str) return "";
        let converted = str.replace(/[0-9]/g, (match) => bnNumbers[Number(match)]);
        converted = converted.replace(/AM/gi, "\u098F\u098F\u09AE").replace(/PM/gi, "\u09AA\u09BF\u098F\u09AE");
        return converted;
      };
      const dateBn = translateToBn(date);
      const timeBn = translateToBn(time);
      const message = `Appointment Rejected
Dear ${patientName},
Your appointment request with ${specialtyEn}, ${doctorNameEn} on ${date} at ${time} has been rejected.
--
\u09AA\u09CD\u09B0\u09BF\u09DF ${patientName},
${doctorNameBn}-\u098F\u09B0 \u09B8\u09BE\u09A5\u09C7 ${dateBn} \u09A4\u09BE\u09B0\u09BF\u0996\u09C7 ${timeBn} \u098F\u09B0 \u0986\u09AA\u09A8\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09AA\u09DF\u09C7\u09A8\u09CD\u099F\u09AE\u09C7\u09A8\u09CD\u099F \u09B0\u09BF\u0995\u09CB\u09DF\u09C7\u09B8\u09CD\u099F\u099F\u09BF \u09AC\u09BE\u09A4\u09BF\u09B2 \u0995\u09B0\u09BE \u09B9\u09DF\u09C7\u099B\u09C7\u0964`;
      const canSendSms = await deductSmsCreditsAndCheck(doctor, supabaseClient);
      if (!canSendSms) {
        console.log(`Doctor ${doctor?.id} has insufficient SMS credits. Skipping SMS.`);
        recordCommunicationLog({
          doctorId: doctor.id,
          appointmentId: appointment.id,
          channel: "sms",
          type: "Request Rejected",
          recipient: appointment.phone,
          status: "Failed",
          gatewayResponse: "Insufficient SMS credits",
          credits: 0
        });
        return;
      }
      const url = "http://www.sylsms.net/api/smsapi";
      const data = new URLSearchParams();
      data.append("api_key", "nWwwn3rEzHfOd6dFsAEf");
      data.append("senderid", "DR. TAWHID");
      let number = appointment.phone.trim();
      if (number.startsWith("01")) {
        number = "88" + number;
      }
      data.append("number", number);
      data.append("message", message);
      const res = await fetch(url, { method: "POST", body: data });
      const result = await res.text();
      const parsed = parseSmsGatewayResult(result);
      recordCommunicationLog({
        doctorId: doctor.id,
        appointmentId: appointment.id,
        channel: "sms",
        type: "Request Rejected",
        recipient: appointment.phone,
        status: parsed.accepted ? "Pending" : "Failed",
        gatewayResponse: parsed.summary,
        credits: 1
      });
      if (!parsed.accepted) {
        console.error("Rejection SMS send failed:", parsed.summary);
      }
    } catch (err) {
      console.error("Error sending rejection SMS:", err);
      if (appointment?.doctor_id) {
        recordCommunicationLog({
          doctorId: appointment.doctor_id,
          appointmentId: appointment.id,
          channel: "sms",
          type: "Request Rejected",
          recipient: appointment.phone,
          status: "Failed",
          gatewayResponse: String(err?.message || "Gateway request failed").slice(0, 80),
          credits: 0
        });
      }
    }
  }
  async function sendRejectionEmail(appointment, supabaseClient) {
    if (!appointment.email || !appointment.doctor_id) {
      console.log("Rejection Email skipped: No email or doctor_id provided.");
      return;
    }
    try {
      const { data: doctor, error } = await supabaseClient.from("doctors").select("*").eq("id", appointment.doctor_id).single();
      if (error || !doctor) return;
      let parsedConfigs = null;
      let isDevEmailDisabled = false;
      try {
        if (doctor.configs) {
          parsedConfigs = JSON.parse(doctor.configs);
          if (Array.isArray(parsedConfigs)) {
            const devSettings = parsedConfigs.find((t) => t.id === "developer-settings");
            if (devSettings) isDevEmailDisabled = !!devSettings.developerDisableSms;
          } else if (parsedConfigs) {
            isDevEmailDisabled = !!parsedConfigs.developerDisableSms;
          }
        }
      } catch (e) {
      }
      if (doctor.developerDisableSms || isDevEmailDisabled) {
        console.log("Rejection Email skipped due to doctor developer disable setting.");
        return;
      }
      const host = process.env.SMTP_HOST;
      const port = Number(process.env.SMTP_PORT);
      const user = process.env.SMTP_USER;
      const pass = process.env.SMTP_PASS;
      const from = process.env.SMTP_FROM || user;
      if (!user || !pass) {
        console.log("Rejection Email skipped: SMTP credentials not configured.");
        return;
      }
      const transporter = import_nodemailer.default.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass }
      });
      const patientName = appointment.patient_name || "Patient";
      const doctorNameEn = doctor.name || "Doctor";
      const doctorNameBn = doctor.plan?.toLowerCase() === "pro" && doctor.nameBn ? doctor.nameBn : doctorNameEn;
      const specialtyEn = doctor.specialty || "Doctor";
      const date = appointment.appointment_date || "";
      const time = appointment.appointment_time || "";
      const bnNumbers = ["\u09E6", "\u09E7", "\u09E8", "\u09E9", "\u09EA", "\u09EB", "\u09EC", "\u09ED", "\u09EE", "\u09EF"];
      const translateToBn = (str) => {
        if (!str) return "";
        let converted = str.replace(/[0-9]/g, (match) => bnNumbers[Number(match)]);
        converted = converted.replace(/AM/gi, "\u098F\u098F\u09AE").replace(/PM/gi, "\u09AA\u09BF\u098F\u09AE");
        return converted;
      };
      const dateBn = translateToBn(date);
      const timeBn = translateToBn(time);
      const subject = `Appointment Rejected - ${doctorNameEn}`;
      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #ef4444;">Appointment Rejected</h2>
          <p>Dear <strong>${patientName}</strong>,</p>
          <p>Your appointment request with <strong>${specialtyEn}, ${doctorNameEn}</strong> on <strong>${date}</strong> at <strong>${time}</strong> has been rejected.</p>
          <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
          <p>\u09AA\u09CD\u09B0\u09BF\u09DF <strong>${patientName}</strong>,</p>
          <p><strong>${doctorNameBn}</strong>-\u098F\u09B0 \u09B8\u09BE\u09A5\u09C7 <strong>${dateBn}</strong> \u09A4\u09BE\u09B0\u09BF\u0996\u09C7 <strong>${timeBn}</strong> \u098F\u09B0 \u0986\u09AA\u09A8\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09AA\u09DF\u09C7\u09A8\u09CD\u099F\u09AE\u09C7\u09A8\u09CD\u099F \u09B0\u09BF\u0995\u09CB\u09DF\u09C7\u09B8\u09CD\u099F\u099F\u09BF \u09AC\u09BE\u09A4\u09BF\u09B2 \u0995\u09B0\u09BE \u09B9\u09DF\u09C7\u099B\u09C7\u0964</p>
          <p style="color: #6b7280; font-size: 12px; margin-top: 20px;">Thank you / \u09A7\u09A8\u09CD\u09AF\u09AC\u09BE\u09A6</p>
        </div>
      `;
      const info = await transporter.sendMail({
        from,
        to: appointment.email,
        subject,
        html
      });
      const accepted = Array.isArray(info.accepted) && info.accepted.length > 0;
      recordCommunicationLog({
        doctorId: doctor.id,
        appointmentId: appointment.id,
        channel: "email",
        type: "Request Rejected",
        recipient: appointment.email,
        status: accepted ? "Delivered" : "Failed",
        gatewayResponse: accepted ? "SMTP accepted" : "Recipient rejected by SMTP",
        credits: 0
      });
    } catch (err) {
      console.error("Error sending rejection email:", err);
      if (appointment?.doctor_id) {
        recordCommunicationLog({
          doctorId: appointment.doctor_id,
          appointmentId: appointment.id,
          channel: "email",
          type: "Request Rejected",
          recipient: appointment.email,
          status: "Failed",
          gatewayResponse: String(err?.message || "SMTP send failed").slice(0, 80),
          credits: 0
        });
      }
    }
  }
  async function sendReminderSms(appointment, supabaseClient, doctor) {
    if (!appointment.phone) return;
    try {
      const patientName = appointment.patient_name || "Patient";
      const doctorNameEn = doctor.name || "Doctor";
      const doctorNameBn = doctor.plan?.toLowerCase() === "pro" && doctor.nameBn ? doctor.nameBn : doctorNameEn;
      const specialtyEn = doctor.specialty || "Doctor";
      const date = appointment.appointment_date || "";
      const time = appointment.appointment_time || "";
      const bnNumbers = ["\u09E6", "\u09E7", "\u09E8", "\u09E9", "\u09EA", "\u09EB", "\u09EC", "\u09ED", "\u09EE", "\u09EF"];
      const translateToBn = (str) => {
        if (!str) return "";
        let converted = str.replace(/[0-9]/g, (match) => bnNumbers[Number(match)]);
        converted = converted.replace("AM", "\u098F\u098F\u09AE").replace("PM", "\u09AA\u09BF\u098F\u09AE");
        return converted;
      };
      const dateBn = translateToBn(date);
      const timeBn = translateToBn(time);
      const message = `Appointment Reminder!
Dear ${patientName},
Your appointment with ${specialtyEn}, ${doctorNameEn} is coming up in about 3 hours.
Time: ${time}

--
\u09AA\u09CD\u09B0\u09BF\u09DF ${patientName},
${doctorNameBn}-\u098F\u09B0 \u09B8\u09BE\u09A5\u09C7 \u0986\u09AA\u09A8\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09AA\u09DF\u09C7\u09A8\u09CD\u099F\u09AE\u09C7\u09A8\u09CD\u099F\u099F\u09BF \u09AA\u09CD\u09B0\u09BE\u09DF \u09E9 \u0998\u09A3\u09CD\u099F\u09BE\u09B0 \u09AE\u09A7\u09CD\u09AF\u09C7 \u09B6\u09C1\u09B0\u09C1 \u09B9\u09AC\u09C7\u0964
\u09B8\u09AE\u09DF: ${timeBn}`;
      const canSendSms = await deductSmsCreditsAndCheck(doctor, supabaseClient);
      if (!canSendSms) {
        console.log(`Doctor ${doctor?.id} has insufficient SMS credits. Skipping SMS.`);
        if (doctor?.id) {
          recordCommunicationLog({
            doctorId: doctor.id,
            appointmentId: appointment.id,
            channel: "sms",
            type: "Appointment Reminder",
            recipient: appointment.phone,
            status: "Failed",
            gatewayResponse: "Insufficient SMS credits",
            credits: 0
          });
        }
        return;
      }
      const url = "http://www.sylsms.net/api/smsapi";
      const data = new URLSearchParams();
      data.append("api_key", "nWwwn3rEzHfOd6dFsAEf");
      data.append("senderid", "DR. TAWHID");
      let number = String(appointment.phone).replace(/\D/g, "");
      if (number.startsWith("01")) {
        number = "88" + number;
      }
      data.append("number", number);
      data.append("message", message);
      const res = await fetch(url, {
        method: "POST",
        body: data
      });
      const result = await res.text();
      const parsed = parseSmsGatewayResult(result);
      if (doctor?.id) {
        recordCommunicationLog({
          doctorId: doctor.id,
          appointmentId: appointment.id,
          channel: "sms",
          type: "Appointment Reminder",
          recipient: appointment.phone,
          status: parsed.accepted ? "Pending" : "Failed",
          gatewayResponse: parsed.summary,
          credits: 1
        });
      }
    } catch (err) {
      console.error("Reminder SMS send error:", err);
      if (doctor?.id) {
        recordCommunicationLog({
          doctorId: doctor.id,
          appointmentId: appointment.id,
          channel: "sms",
          type: "Appointment Reminder",
          recipient: appointment.phone,
          status: "Failed",
          gatewayResponse: String(err?.message || "Gateway request failed").slice(0, 80),
          credits: 0
        });
      }
    }
  }
  async function sendReminderEmail(appointment, supabaseClient, doctor) {
    if (!appointment.email) return;
    try {
      const host = process.env.SMTP_HOST;
      const port = Number(process.env.SMTP_PORT);
      const user = process.env.SMTP_USER;
      const pass = process.env.SMTP_PASS;
      const from = process.env.SMTP_FROM || '"ChamberRx" <noreply@chamberrx.org>';
      if (!host || !user || !pass) return;
      const transporter = import_nodemailer.default.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass }
      });
      const patientName = appointment.patient_name || "Patient";
      const doctorNameEn = doctor.name || "Doctor";
      const doctorNameBn = doctor.plan?.toLowerCase() === "pro" && doctor.nameBn ? doctor.nameBn : doctorNameEn;
      const specialtyEn = doctor.specialty || "Doctor";
      const date = appointment.appointment_date || "";
      const time = appointment.appointment_time || "";
      const bnNumbers = ["\u09E6", "\u09E7", "\u09E8", "\u09E9", "\u09EA", "\u09EB", "\u09EC", "\u09ED", "\u09EE", "\u09EF"];
      const translateToBn = (str) => {
        if (!str) return "";
        let converted = str.replace(/[0-9]/g, (match) => bnNumbers[Number(match)]);
        converted = converted.replace("AM", "\u098F\u098F\u09AE").replace("PM", "\u09AA\u09BF\u098F\u09AE");
        return converted;
      };
      const dateBn = translateToBn(date);
      const timeBn = translateToBn(time);
      const subject = `Appointment Reminder - ${doctorNameEn}`;
      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #8b5cf6;">Appointment Reminder</h2>
          <p>Dear <strong>${patientName}</strong>,</p>
          <p>This is a reminder for your upcoming appointment with <strong>${specialtyEn}, ${doctorNameEn}</strong>.</p>
          <div style="background-color: #f3f4f6; padding: 15px; border-radius: 8px; margin: 15px 0;">
            <p style="margin: 5px 0;"><strong>Date:</strong> ${date}</p>
            <p style="margin: 5px 0;"><strong>Time:</strong> ${time}</p>
          </div>
          <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
          <p>\u09AA\u09CD\u09B0\u09BF\u09DF <strong>${patientName}</strong>,</p>
          <p>\u0986\u09AA\u09A8\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09AA\u09DF\u09C7\u09A8\u09CD\u099F\u09AE\u09C7\u09A8\u09CD\u099F\u099F\u09BF <strong>${doctorNameBn}</strong>-\u098F\u09B0 \u09B8\u09BE\u09A5\u09C7 \u09B6\u09C0\u0998\u09CD\u09B0\u0987 \u09B6\u09C1\u09B0\u09C1 \u09B9\u09AC\u09C7\u0964</p>
          <div style="background-color: #f3f4f6; padding: 15px; border-radius: 8px; margin: 15px 0;">
            <p style="margin: 5px 0;"><strong>\u09A4\u09BE\u09B0\u09BF\u0996:</strong> ${dateBn}</p>
            <p style="margin: 5px 0;"><strong>\u09B8\u09AE\u09DF:</strong> ${timeBn}</p>
          </div>
        </div>
      `;
      const info = await transporter.sendMail({
        from,
        to: appointment.email,
        subject,
        html
      });
      if (doctor?.id) {
        const accepted = Array.isArray(info.accepted) && info.accepted.length > 0;
        recordCommunicationLog({
          doctorId: doctor.id,
          appointmentId: appointment.id,
          channel: "email",
          type: "Appointment Reminder",
          recipient: appointment.email,
          status: accepted ? "Delivered" : "Failed",
          gatewayResponse: accepted ? "SMTP accepted" : "Recipient rejected by SMTP",
          credits: 0
        });
      }
    } catch (err) {
      console.error("Reminder Email send error:", err);
      if (doctor?.id) {
        recordCommunicationLog({
          doctorId: doctor.id,
          appointmentId: appointment.id,
          channel: "email",
          type: "Appointment Reminder",
          recipient: appointment.email,
          status: "Failed",
          gatewayResponse: String(err?.message || "SMTP send failed").slice(0, 80),
          credits: 0
        });
      }
    }
  }
  async function sendVisitedSms(appointment, supabaseClient) {
    if (!appointment.phone || !appointment.doctor_id) {
      console.log("Visited SMS skipped: No phone or doctor_id provided.");
      return;
    }
    try {
      const { data: doctor, error } = await supabaseClient.from("doctors").select("*").eq("id", appointment.doctor_id).single();
      if (error || !doctor) return;
      let parsedConfigs = null;
      let isDevSmsDisabled = false;
      try {
        if (doctor.configs) {
          parsedConfigs = JSON.parse(doctor.configs);
          if (Array.isArray(parsedConfigs)) {
            const devSettings = parsedConfigs.find((t) => t.id === "developer-settings");
            if (devSettings) isDevSmsDisabled = !!devSettings.developerDisableSms;
          } else if (parsedConfigs) {
            isDevSmsDisabled = !!parsedConfigs.developerDisableSms;
          }
        }
      } catch (e) {
      }
      if (doctor.developerDisableSms || isDevSmsDisabled) {
        console.log("Visited SMS skipped due to doctor developer disable setting.");
        return;
      }
      console.log("Sending Visited SMS via external API...");
      const patientName = appointment.patient_name || "Patient";
      const doctorNameEn = doctor.name || "Doctor";
      const doctorNameBn = doctor.plan?.toLowerCase() === "pro" && doctor.nameBn ? doctor.nameBn : doctorNameEn;
      const date = appointment.appointment_date || "";
      const bnNumbers = ["\u09E6", "\u09E7", "\u09E8", "\u09E9", "\u09EA", "\u09EB", "\u09EC", "\u09ED", "\u09EE", "\u09EF"];
      const translateToBn = (str) => {
        if (!str) return "";
        let converted = str.replace(/[0-9]/g, (match) => bnNumbers[Number(match)]);
        return converted;
      };
      const dateBn = translateToBn(date);
      const message = `Thank You
Dear ${patientName},
Thank you for visiting ${doctorNameEn} on ${date}. Wishing you good health!
--
\u09AA\u09CD\u09B0\u09BF\u09DF ${patientName},
${dateBn} \u09A4\u09BE\u09B0\u09BF\u0996\u09C7 ${doctorNameBn}-\u098F\u09B0 \u09B8\u09BE\u09A5\u09C7 \u09B8\u09BE\u0995\u09CD\u09B7\u09BE\u09CE \u0995\u09B0\u09BE\u09B0 \u099C\u09A8\u09CD\u09AF \u0986\u09AA\u09A8\u09BE\u0995\u09C7 \u09A7\u09A8\u09CD\u09AF\u09AC\u09BE\u09A6\u0964 \u0986\u09AA\u09A8\u09BE\u09B0 \u09B8\u09C1\u09B8\u09CD\u09AC\u09BE\u09B8\u09CD\u09A5\u09CD\u09AF \u0995\u09BE\u09AE\u09A8\u09BE \u0995\u09B0\u099B\u09BF!`;
      const canSendSms = await deductSmsCreditsAndCheck(doctor, supabaseClient);
      if (!canSendSms) {
        console.log(`Doctor ${doctor?.id} has insufficient SMS credits. Skipping SMS.`);
        recordCommunicationLog({
          doctorId: doctor.id,
          appointmentId: appointment.id,
          channel: "sms",
          type: "After-Visit Thank You",
          recipient: appointment.phone,
          status: "Failed",
          gatewayResponse: "Insufficient SMS credits",
          credits: 0
        });
        return;
      }
      const url = "http://www.sylsms.net/api/smsapi";
      const data = new URLSearchParams();
      data.append("api_key", "nWwwn3rEzHfOd6dFsAEf");
      data.append("senderid", "DR. TAWHID");
      let number = String(appointment.phone).replace(/\D/g, "");
      if (number.startsWith("01")) {
        number = "88" + number;
      }
      data.append("number", number);
      data.append("message", message);
      const res = await fetch(url, { method: "POST", body: data });
      const result = await res.text();
      const parsed = parseSmsGatewayResult(result);
      recordCommunicationLog({
        doctorId: doctor.id,
        appointmentId: appointment.id,
        channel: "sms",
        type: "After-Visit Thank You",
        recipient: appointment.phone,
        status: parsed.accepted ? "Pending" : "Failed",
        gatewayResponse: parsed.summary,
        credits: 1
      });
      if (!parsed.accepted) {
        console.error("Visited SMS send failed:", parsed.summary);
      }
    } catch (err) {
      console.error("Error sending visited SMS:", err);
      if (appointment?.doctor_id) {
        recordCommunicationLog({
          doctorId: appointment.doctor_id,
          appointmentId: appointment.id,
          channel: "sms",
          type: "After-Visit Thank You",
          recipient: appointment.phone,
          status: "Failed",
          gatewayResponse: String(err?.message || "Gateway request failed").slice(0, 80),
          credits: 0
        });
      }
    }
  }
  async function sendVisitedEmail(appointment, supabaseClient) {
    if (!appointment.email || !appointment.doctor_id) {
      console.log("Visited Email skipped: No email or doctor_id provided.");
      return;
    }
    try {
      const { data: doctor, error } = await supabaseClient.from("doctors").select("*").eq("id", appointment.doctor_id).single();
      if (error || !doctor) return;
      let parsedConfigs = null;
      let isDevEmailDisabled = false;
      try {
        if (doctor.configs) {
          parsedConfigs = JSON.parse(doctor.configs);
          if (Array.isArray(parsedConfigs)) {
            const devSettings = parsedConfigs.find((t) => t.id === "developer-settings");
            if (devSettings) isDevEmailDisabled = !!devSettings.developerDisableEmail;
          } else if (parsedConfigs) {
            isDevEmailDisabled = !!parsedConfigs.developerDisableEmail;
          }
        }
      } catch (e) {
      }
      if (doctor.developerDisableEmail || isDevEmailDisabled) {
        console.log("Visited Email skipped due to doctor developer disable setting.");
        return;
      }
      const host = process.env.SMTP_HOST;
      const port = Number(process.env.SMTP_PORT);
      const user = process.env.SMTP_USER;
      const pass = process.env.SMTP_PASS;
      const from = process.env.SMTP_FROM || user;
      if (!user || !pass) {
        console.log("Visited Email skipped: SMTP credentials not configured.");
        return;
      }
      const transporter = import_nodemailer.default.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass }
      });
      const patientName = appointment.patient_name || "Patient";
      const doctorNameEn = doctor.name || "Doctor";
      const doctorNameBn = doctor.plan?.toLowerCase() === "pro" && doctor.nameBn ? doctor.nameBn : doctorNameEn;
      const date = appointment.appointment_date || "";
      const bnNumbers = ["\u09E6", "\u09E7", "\u09E8", "\u09E9", "\u09EA", "\u09EB", "\u09EC", "\u09ED", "\u09EE", "\u09EF"];
      const translateToBn = (str) => {
        if (!str) return "";
        let converted = str.replace(/[0-9]/g, (match) => bnNumbers[Number(match)]);
        return converted;
      };
      const dateBn = translateToBn(date);
      const subject = `Thank You for Your Visit - ${doctorNameEn}`;
      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #3b82f6;">Thank You</h2>
          <p>Dear <strong>${patientName}</strong>,</p>
          <p>Thank you for visiting <strong>${doctorNameEn}</strong> on <strong>${date}</strong>. Wishing you good health!</p>
          <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
          <p>\u09AA\u09CD\u09B0\u09BF\u09DF <strong>${patientName}</strong>,</p>
          <p><strong>${dateBn}</strong> \u09A4\u09BE\u09B0\u09BF\u0996\u09C7 <strong>${doctorNameBn}</strong>-\u098F\u09B0 \u09B8\u09BE\u09A5\u09C7 \u09B8\u09BE\u0995\u09CD\u09B7\u09BE\u09CE \u0995\u09B0\u09BE\u09B0 \u099C\u09A8\u09CD\u09AF \u0986\u09AA\u09A8\u09BE\u0995\u09C7 \u09A7\u09A8\u09CD\u09AF\u09AC\u09BE\u09A6\u0964 \u0986\u09AA\u09A8\u09BE\u09B0 \u09B8\u09C1\u09B8\u09CD\u09AC\u09BE\u09B8\u09CD\u09A5\u09CD\u09AF \u0995\u09BE\u09AE\u09A8\u09BE \u0995\u09B0\u099B\u09BF!</p>
          <p style="color: #6b7280; font-size: 12px; margin-top: 20px;">Thank you / \u09A7\u09A8\u09CD\u09AF\u09AC\u09BE\u09A6</p>
        </div>
      `;
      const info = await transporter.sendMail({
        from,
        to: appointment.email,
        subject,
        html
      });
      const accepted = Array.isArray(info.accepted) && info.accepted.length > 0;
      recordCommunicationLog({
        doctorId: doctor.id,
        appointmentId: appointment.id,
        channel: "email",
        type: "After-Visit Thank You",
        recipient: appointment.email,
        status: accepted ? "Delivered" : "Failed",
        gatewayResponse: accepted ? "SMTP accepted" : "Recipient rejected by SMTP",
        credits: 0
      });
    } catch (err) {
      console.error("Error sending visited email:", err);
      if (appointment?.doctor_id) {
        recordCommunicationLog({
          doctorId: appointment.doctor_id,
          appointmentId: appointment.id,
          channel: "email",
          type: "After-Visit Thank You",
          recipient: appointment.email,
          status: "Failed",
          gatewayResponse: String(err?.message || "SMTP send failed").slice(0, 80),
          credits: 0
        });
      }
    }
  }
  app.post("/api/appointments", async (req, res) => {
    if (!supabase) {
      return res.status(503).json({ error: "Supabase not configured on server" });
    }
    try {
      const newAppointment = { ...req.body };
      if (newAppointment.doctor_id && newAppointment.appointment_date && (newAppointment.token_number || newAppointment.token_system_enabled_at_booking)) {
        const { data: existingAppts } = await supabase.from("appointments").select("token_number, status").eq("doctor_id", newAppointment.doctor_id).eq("appointment_date", newAppointment.appointment_date);
        const activeExisting = (existingAppts || []).filter(
          (a) => a.status !== "cancelled" && a.status !== "rejected"
        );
        const normalizeTokenNum = (tn) => {
          if (!tn) return 0;
          const str = String(tn).trim();
          const stripped = str.replace(/^T-/i, "").replace(/^CRX-/i, "");
          if (stripped.length === 4 && /^\d+$/.test(stripped)) {
            return parseInt(stripped.substring(2), 10) || 0;
          }
          const num = parseInt(stripped, 10);
          return isNaN(num) ? 0 : num;
        };
        let maxToken = 0;
        const usedTokens = /* @__PURE__ */ new Set();
        activeExisting.forEach((a) => {
          if (a.token_number) {
            const clean = String(a.token_number).trim();
            usedTokens.add(clean);
            usedTokens.add(clean.replace(/^T-/i, ""));
            const n = normalizeTokenNum(clean);
            if (n > maxToken) maxToken = n;
          }
        });
        const requestedToken = newAppointment.token_number ? String(newAppointment.token_number).trim() : "";
        if (!requestedToken || usedTokens.has(requestedToken) || usedTokens.has(requestedToken.replace(/^T-/i, ""))) {
          newAppointment.token_number = String(maxToken + 1).padStart(2, "0");
        }
      }
      const { error } = await supabase.from("appointments").insert([newAppointment]);
      if (error) {
        console.error("Server error inserting appointment:", JSON.stringify(error, null, 2));
        return res.status(500).json({ error: error.message });
      }
      sendConfirmationSms(newAppointment, supabase).catch(console.error);
      sendConfirmationEmail(newAppointment, supabase).catch(console.error);
      sendDoctorNotificationEmail(newAppointment, supabase).catch(console.error);
      const lockKey = `${newAppointment.doctor_id}:${newAppointment.appointment_date}:${newAppointment.appointment_time}`;
      slotLocks.delete(lockKey);
      broadcastToDoctor(newAppointment.doctor_id, {
        type: "appointment_created",
        appointment: newAppointment
      });
      broadcastToDoctor(newAppointment.doctor_id, {
        type: "slot_unlocked",
        doctorId: newAppointment.doctor_id,
        date: newAppointment.appointment_date,
        slot: newAppointment.appointment_time
      });
      res.json({ success: true, data: newAppointment });
    } catch (err) {
      console.error("Server exception inserting appointment:", err);
      res.status(500).json({ error: err.message || "Failed to insert appointment" });
    }
  });
  app.put("/api/appointments/:id", async (req, res) => {
    if (!supabase) {
      return res.status(503).json({ error: "Supabase not configured on server" });
    }
    try {
      const { id } = req.params;
      const updates = req.body;
      const { data: existingAppt } = await supabase.from("appointments").select("status").eq("id", id).single();
      const wasPending = existingAppt?.status === "pending";
      const wasNotCancelled = existingAppt?.status !== "cancelled";
      const wasNotRejected = existingAppt?.status !== "rejected";
      const wasNotVisited = existingAppt?.status !== "visited";
      const { data, error } = await supabase.from("appointments").update(updates).eq("id", id).select().single();
      if (error) {
        console.error("Server error updating appointment:", error);
        return res.status(500).json({ error: error.message });
      }
      if (wasPending && data.status === "approved") {
        sendConfirmationSms(data, supabase, true).catch(console.error);
        sendConfirmationEmail(data, supabase, true).catch(console.error);
      }
      if (wasNotCancelled && data.status === "cancelled") {
        sendCancellationSms(data, supabase).catch(console.error);
        sendCancellationEmail(data, supabase).catch(console.error);
      }
      if (wasNotRejected && data.status === "rejected") {
        console.log("Sending rejection notifications...");
        sendRejectionSms(data, supabase).catch(console.error);
        sendRejectionEmail(data, supabase).catch(console.error);
      }
      if (wasNotVisited && data.status === "visited") {
        console.log("Sending visited notifications...");
        sendVisitedSms(data, supabase).catch(console.error);
        sendVisitedEmail(data, supabase).catch(console.error);
      }
      broadcastToDoctor(data.doctor_id, {
        type: data.status === "cancelled" || data.status === "rejected" ? "appointment_cancelled" : "appointment_updated",
        appointment: data
      });
      res.json({ success: true, data });
    } catch (err) {
      console.error("Server exception updating appointment:", err);
      res.status(500).json({ error: err.message || "Failed to update appointment" });
    }
  });
  function getNumericId(id) {
    if (!id || id === "default") return 1;
    let hash = 0;
    for (let i = 0; i < id.length; i++) {
      hash = (hash << 5) - hash + id.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash) || 1;
  }
  app.get("/api/clinic-tv-state", async (req, res) => {
    if (!supabase) {
      return res.json({ currentServingToken: null, calledToken: null, lastUpdated: Date.now() });
    }
    const doctorId = req.query.doctorId || "default";
    const numId = getNumericId(doctorId);
    try {
      const { data, error } = await supabase.from("clinic_tv_state").select("*").eq("id", numId).maybeSingle();
      if (error) {
        console.error("Server error fetching clinic TV state:", error);
      }
      res.json(data || { currentServingToken: null, calledToken: null, lastUpdated: Date.now() });
    } catch (err) {
      res.json({ currentServingToken: null, calledToken: null, lastUpdated: Date.now() });
    }
  });
  app.post("/api/clinic-tv-state", async (req, res) => {
    const { doctorId, ...state } = req.body;
    const docId = doctorId || "default";
    const nextState = {
      currentServingToken: state.currentServingToken ?? null,
      calledToken: state.calledToken ?? null,
      lastUpdated: state.lastUpdated || Date.now(),
      doctorName: state.doctorName,
      roomNumber: state.roomNumber
    };
    if (!supabase) {
      broadcastToDoctor(docId, { type: "clinic_tv_updated", state: nextState });
      return res.json({ success: true, data: nextState });
    }
    const numId = getNumericId(docId);
    try {
      const { error } = await supabase.from("clinic_tv_state").upsert({
        id: numId,
        ...nextState
      });
      if (error) {
        console.error("Server error updating clinic TV state:", error);
        return res.json({ success: false, error });
      }
      broadcastToDoctor(docId, { type: "clinic_tv_updated", state: nextState });
      res.json({ success: true, data: nextState });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  app.get("/api/admin-transactions", async (req, res) => {
    if (!supabase) {
      return res.status(503).json({ error: "Supabase not configured on server" });
    }
    try {
      const { data, error } = await supabase.from("admin_transactions").select("*");
      if (error) return res.status(500).json({ error: error.message });
      res.json(data || []);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  app.post("/api/admin-transactions", async (req, res) => {
    if (!supabase) {
      return res.status(503).json({ error: "Supabase not configured on server" });
    }
    try {
      const txns = req.body;
      if (!Array.isArray(txns)) return res.status(400).json({ error: "Expected array" });
      const { data: existingTxns } = await supabase.from("admin_transactions").select("id");
      const existingIds = new Set(existingTxns?.map((t) => t.id) || []);
      const newTxns = txns.filter((t) => !existingIds.has(t.id));
      const { error } = await supabase.from("admin_transactions").upsert(txns);
      if (error) return res.status(500).json({ error: error.message });
      for (const t of newTxns) {
        if (t.plan && t.plan.includes("Domain") || t.doctorName && t.doctorName.includes("Domain")) {
          sendAdminNotification("Domain Request", `A new domain request was submitted.
Doctor: ${t.doctorName}
Plan: ${t.plan}
Amount: ${t.payout || t.totalAmount}`).catch(console.error);
        } else {
          sendAdminNotification("Transaction", `A new transaction was submitted.
Doctor: ${t.doctorName}
Status: ${t.status}
Amount: ${t.totalAmount || t.payout}`).catch(console.error);
        }
      }
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  app.get("/api/admin-tickets", async (req, res) => {
    if (!supabase) {
      return res.status(503).json({ error: "Supabase not configured on server" });
    }
    try {
      const { data, error } = await supabase.from("admin_tickets").select("*");
      if (error) return res.status(500).json({ error: error.message });
      res.json(data || []);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  app.post("/api/admin-tickets", async (req, res) => {
    if (!supabase) {
      return res.status(503).json({ error: "Supabase not configured on server" });
    }
    try {
      const tickets = req.body;
      if (!Array.isArray(tickets)) return res.status(400).json({ error: "Expected array" });
      const { data: existingTickets } = await supabase.from("admin_tickets").select("id, messages");
      const existingMap = new Map(existingTickets?.map((t) => [t.id, t]) || []);
      const { error } = await supabase.from("admin_tickets").upsert(tickets);
      if (error) return res.status(500).json({ error: error.message });
      for (const t of tickets) {
        const existing = existingMap.get(t.id);
        if (!existing) {
          if (t.category === "Review" || t.subject?.includes("Review")) {
            sendAdminNotification("Review", `A new review ticket was submitted.
Subject: ${t.subject}
Sender: ${t.sender}`).catch(console.error);
          } else {
            sendAdminNotification("Message", `A new message ticket was submitted.
Subject: ${t.subject}
Sender: ${t.sender}
Category: ${t.category}`).catch(console.error);
          }
        } else if (existing.messages && t.messages && t.messages.length > existing.messages.length) {
          sendAdminNotification("Message", `A new reply was added to ticket: ${t.subject}
Sender: ${t.sender}`).catch(console.error);
        }
      }
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  app.post("/api/generate-service-descriptions", async (req, res) => {
    try {
      const { services, specialty, doctorName } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "Gemini API key is not configured on the server." });
      }
      if (!Array.isArray(services) || services.length === 0) {
        return res.json({ descriptions: {} });
      }
      const genAI = new import_genai.GoogleGenAI(apiKey);
      const model = genAI.getGenerativeModel({
        model: "gemini-1.5-flash",
        generationConfig: {
          responseMimeType: "application/json"
        }
      });
      const prompt = `You are an expert medical copywriter. Write empathetic and concise descriptions for the following medical services offered by a doctor.
      
Information:
- Doctor Name: ${doctorName || "Our specialist"}
- Specialty: ${specialty || "specialized"}
- Services: ${JSON.stringify(services)}

Constraints:
- Return the response ONLY in JSON format as a mapping of service names to their generated descriptions.
- Each description should be exactly one or two sentences, under 30 words.
- Use VERY EASY, plain English. Avoid complex medical jargon. Explain the service so that anyone can easily understand it.
- Ensure it sounds warm, professional, and trustworthy.
`;
      const result = await model.generateContent(prompt);
      const response = await result.response;
      let responseText = response.text() || "{}";
      responseText = responseText.replace(/```json/gi, "").replace(/```/g, "").trim();
      const jsonResponse = JSON.parse(responseText);
      res.json({ descriptions: jsonResponse });
    } catch (error) {
      console.error("AI Service Description Generation Error:", error);
      res.status(500).json({ error: error.message || "Failed to generate service descriptions" });
    }
  });
  const NAMESILO_API_KEY = "58c7365923d78eb9c3b0be84ab0c91db907b3d24926b36a680c99efb2ea90069";
  const DOMAIN_MARKUP = 0;
  app.get("/api/domains/search", async (req, res) => {
    const { domain } = req.query;
    if (!domain || typeof domain !== "string") {
      return res.status(400).json({ error: "Domain query parameter is required" });
    }
    try {
      let baseDomain = domain.toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9.-]/g, "");
      const tlds = [".com", ".shop", ".wiki", ".sbs", ".click", ".help", ".biz", ".life", ".icu", ".top", ".xyz", ".asia", ".best", ".buzz", ".casa", ".co", ".courses", ".digital", ".fit", ".ink", ".live", ".online", ".pro", ".pw", ".reisen", ".rest", ".boats", ".homes", ".yachts", ".autos", ".site", ".space", ".study", ".surf", ".uno", ".website", ".work", ".bond", ".cyou", ".cfd", ".beauty", ".hair", ".skin", ".makeup", ".quest", ".lat", ".forum", ".my", ".qpon"];
      if (baseDomain.includes(".")) {
        baseDomain = baseDomain.substring(0, baseDomain.indexOf("."));
      }
      const searchDomains = tlds.map((tld) => `${baseDomain}${tld}`);
      const domainQuery = searchDomains.join(",");
      let tldPrices = {};
      try {
        const pricesResponse = await fetch(`https://www.namesilo.com/api/getPrices?version=1&type=xml&key=${NAMESILO_API_KEY}`);
        const pricesXml = await pricesResponse.text();
        const pricesData = await (0, import_xml2js.parseStringPromise)(pricesXml);
        const replyObj = pricesData.namesilo?.reply?.[0];
        if (replyObj) {
          tlds.forEach((tld) => {
            const ext = tld.replace(".", "");
            if (replyObj[ext] && replyObj[ext][0]) {
              tldPrices[tld] = {
                reg: parseFloat(replyObj[ext][0].registration[0]),
                renew: parseFloat(replyObj[ext][0].renew[0])
              };
            }
          });
        }
      } catch (e) {
        console.error("Failed to fetch TLD prices", e);
      }
      const response = await fetch(`https://www.namesilo.com/api/checkRegisterAvailability?version=1&type=xml&key=${NAMESILO_API_KEY}&domains=${domainQuery}`);
      const xml = await response.text();
      const data = await (0, import_xml2js.parseStringPromise)(xml);
      const reply = data.namesilo?.reply?.[0];
      if (!reply) {
        throw new Error("Invalid response from NameSilo");
      }
      const availableDomainsRaw = reply.available?.[0]?.domain || [];
      const unavailableDomainsRaw = reply.unavailable?.[0]?.domain || [];
      const EXCHANGE_RATE_USD_TO_BDT = await getBdtRate();
      let results = [];
      const availableList = Array.isArray(availableDomainsRaw) ? availableDomainsRaw : availableDomainsRaw ? [availableDomainsRaw] : [];
      availableList.forEach((d) => {
        const domainName = typeof d === "object" ? d._ || d : d;
        if (!domainName) return;
        let priceUsd = 10.99;
        if (typeof d === "object" && d.$ && d.$.price) {
          priceUsd = parseFloat(d.$.price);
        }
        const isCom = domainName.endsWith(".com");
        if (priceUsd >= 4 && !isCom) return;
        let priceBdt = priceUsd * (isCom ? 4 : 10) * EXCHANGE_RATE_USD_TO_BDT;
        let renewalPriceBdt = priceBdt;
        const domainExt = domainName.substring(domainName.lastIndexOf("."));
        const tldInfo = tldPrices[domainExt];
        const renewUsd = tldInfo ? tldInfo.renew : d.$ && d.$.renew ? parseFloat(d.$.renew) : priceUsd;
        const regUsd = tldInfo ? tldInfo.reg : priceUsd;
        const actualRenewPriceBdt = renewUsd * EXCHANGE_RATE_USD_TO_BDT;
        const actualRegPriceBdt = regUsd * EXCHANGE_RATE_USD_TO_BDT;
        if (Math.abs(actualRenewPriceBdt - actualRegPriceBdt) > 1) {
          renewalPriceBdt = actualRenewPriceBdt * 1.5;
        } else {
          renewalPriceBdt = actualRenewPriceBdt * (isCom ? 4 : 10);
        }
        results.push({
          domain: domainName,
          available: true,
          price: priceBdt,
          renewalPrice: renewalPriceBdt
        });
      });
      const unavailableList = Array.isArray(unavailableDomainsRaw) ? unavailableDomainsRaw : unavailableDomainsRaw ? [unavailableDomainsRaw] : [];
      unavailableList.forEach((d) => {
        const domainName = typeof d === "object" ? d._ || d : d;
        if (!domainName) return;
        results.push({
          domain: domainName,
          available: false,
          price: null
        });
      });
      results = results.filter((r) => !r.available || r.available && r.price !== null && r.price <= 5e4);
      const originalSearch = domain.toLowerCase().trim();
      results.sort((a, b) => {
        const aIsExact = a.domain === originalSearch;
        const bIsExact = b.domain === originalSearch;
        if (aIsExact && !bIsExact) return -1;
        if (!aIsExact && bIsExact) return 1;
        if (a.available !== b.available) {
          return a.available ? -1 : 1;
        }
        const aExt = a.domain.substring(a.domain.lastIndexOf("."));
        const bExt = b.domain.substring(b.domain.lastIndexOf("."));
        const aIndex = tlds.indexOf(aExt);
        const bIndex = tlds.indexOf(bExt);
        return (aIndex === -1 ? 999 : aIndex) - (bIndex === -1 ? 999 : bIndex);
      });
      res.json(results);
    } catch (error) {
      console.error("Domain search error:", error);
      res.status(500).json({ error: "Failed to check domain availability" });
    }
  });
  app.get("/api/domains/list", async (req, res) => {
    try {
      const url = `https://www.namesilo.com/api/listDomains?version=1&type=xml&key=${NAMESILO_API_KEY}`;
      const response = await fetch(url);
      const xml = await response.text();
      const data = await (0, import_xml2js.parseStringPromise)(xml);
      const reply = data.namesilo?.reply?.[0];
      const code = reply?.code?.[0];
      if (code === "300") {
        const domains = reply?.domains?.[0]?.domain || [];
        const domainList = domains.map((d) => typeof d === "string" ? d : d._ || d);
        return res.json({ success: true, domains: domainList });
      } else {
        return res.status(400).json({ error: reply?.detail?.[0] || "Failed to list domains" });
      }
    } catch (error) {
      console.error("List domains error:", error);
      res.status(500).json({ error: "Server error listing domains" });
    }
  });
  app.post("/api/domains/configure-dns", async (req, res) => {
    const { domain, targetValue, recordType = "CNAME" } = req.body;
    if (!domain || !targetValue) {
      return res.status(400).json({ error: "Domain and target value are required" });
    }
    try {
      const rrhost = recordType === "CNAME" ? "www" : "";
      const url = `https://www.namesilo.com/api/dnsAddRecord?version=1&type=xml&key=${NAMESILO_API_KEY}&domain=${domain}&rrtype=${recordType}&rrhost=${rrhost}&rrvalue=${targetValue}&rrttl=3600`;
      const response = await fetch(url);
      const xml = await response.text();
      const data = await (0, import_xml2js.parseStringPromise)(xml);
      const reply = data.namesilo?.reply?.[0];
      const code = reply?.code?.[0];
      if (code === "300" || code === "280") {
        return res.json({ success: true, message: "DNS configured successfully" });
      } else {
        console.error("NameSilo DNS error:", reply?.detail?.[0]);
        return res.status(400).json({ error: reply?.detail?.[0] || "Failed to configure DNS" });
      }
    } catch (error) {
      console.error("DNS config error:", error);
      res.status(500).json({ error: "Server error configuring DNS" });
    }
  });
  app.post("/api/indexing/publish", async (req, res) => {
    const { url, type = "URL_UPDATED" } = req.body;
    if (!url) {
      return res.status(400).json({ error: "URL is required" });
    }
    try {
      const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
      const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
      if (!clientEmail || clientEmail === "undefined" || !privateKey || privateKey === "undefined") {
        return res.status(500).json({ error: "Google API credentials are not configured on the server." });
      }
      const jwtClient = new import_googleapis.google.auth.JWT({
        email: clientEmail,
        key: privateKey,
        scopes: ["https://www.googleapis.com/auth/indexing"]
      });
      await jwtClient.authorize();
      const response = await import_googleapis.google.indexing("v3").urlNotifications.publish({
        auth: jwtClient,
        requestBody: {
          url,
          type
        }
      });
      res.json({ success: true, data: response.data });
    } catch (error) {
      const errString = String(error.message || error);
      if (error?.code === 403 || errString.includes("has not been used in project") || errString.includes("disabled")) {
        return res.json({ success: true, warning: "Indexing API disabled, skipping actual request." });
      }
      console.error("Indexing API error:", error);
      res.status(500).json({ error: errString || "Failed to notify Google Indexing API" });
    }
  });
  app.post("/api/indexing/status", async (req, res) => {
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({ error: "URL is required" });
    }
    try {
      const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
      const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
      if (!clientEmail || clientEmail === "undefined" || !privateKey || privateKey === "undefined") {
        return res.status(500).json({ error: "Google API credentials are not configured on the server." });
      }
      const jwtClient = new import_googleapis.google.auth.JWT({
        email: clientEmail,
        key: privateKey,
        scopes: ["https://www.googleapis.com/auth/indexing"]
      });
      await jwtClient.authorize();
      const response = await import_googleapis.google.indexing("v3").urlNotifications.getMetadata({
        auth: jwtClient,
        url
      });
      res.json({ success: true, data: response.data });
    } catch (err) {
      const errString = String(err.message || err);
      if (err?.code === 404) {
        return res.json({ success: true, data: { status: "NOT_FOUND" } });
      }
      if (err?.code === 403 || errString.includes("has not been used in project") || errString.includes("disabled")) {
        return res.json({ success: true, data: { status: "NOT_FOUND", warning: "API disabled" } });
      }
      console.error("Google Indexing API Status Error:", err);
      res.status(500).json({ error: errString || "Failed to get indexing status" });
    }
  });
  const shouldRunCron = (process.env.NODE_ENV === "production" || process.env.ENABLE_CRON === "true") && !!supabase;
  if (shouldRunCron) {
    import_node_cron.default.schedule("0 */3 * * *", async () => {
      try {
        console.log("Running scheduled Google Indexing status check...");
        const { data: doctors, error } = await supabase.from("doctors").select("id, name, webPageState").eq("webPageState", "Indexing");
        if (error || !doctors || doctors.length === 0) return;
        const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
        const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
        if (!clientEmail || clientEmail === "undefined" || !privateKey || privateKey === "undefined") {
          console.log("CRON Indexing: Missing Google API credentials, skipping.");
          return;
        }
        const jwtClient = new import_googleapis.google.auth.JWT({
          email: clientEmail,
          key: privateKey,
          scopes: ["https://www.googleapis.com/auth/indexing"]
        });
        await jwtClient.authorize();
        for (const doctor of doctors) {
          const doctorSlug = (doctor.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-") || "doctor";
          const url = `https://chamberrx.org/${doctorSlug}`;
          try {
            const response = await import_googleapis.google.indexing("v3").urlNotifications.getMetadata({
              auth: jwtClient,
              url
            });
            if (response.data && response.data.urlNotificationMetadata) {
              const { error: updateError } = await supabase.from("doctors").update({ webPageState: "Active" }).eq("id", doctor.id);
              if (!updateError) {
                console.log(`Updated doctor ${doctor.id} to Active state.`);
              }
            }
          } catch (err) {
            const errString = String(err.message || err);
            if (err?.code !== 404 && !errString.includes("has not been used in project") && !errString.includes("disabled")) {
              console.error(`Error checking status for URL ${url}:`, errString);
            }
          }
        }
      } catch (err) {
        console.error("CRON Indexing check error:", err);
      }
    });
    import_node_cron.default.schedule("*/5 * * * *", async () => {
      try {
        console.log("Running scheduled Reminder check...");
        const { data: allDocs, error: docsError } = await supabase.from("doctors").select("id, name, nameBn, plan, specialty, configs, smsCredits");
        if (docsError || !allDocs || allDocs.length === 0) return;
        const doctors = allDocs.filter((d) => {
          try {
            const confs = JSON.parse(d.configs || "[]");
            const rConf = confs.find((c) => c.id === "reminder-settings");
            return !!(rConf && rConf.enabled);
          } catch (e) {
            return false;
          }
        });
        if (doctors.length === 0) return;
        const nowBd = new Date((/* @__PURE__ */ new Date()).toLocaleString("en-US", { timeZone: "Asia/Dhaka" }));
        const yyyy = nowBd.getFullYear();
        const mm = String(nowBd.getMonth() + 1).padStart(2, "0");
        const dd = String(nowBd.getDate()).padStart(2, "0");
        const todayStr = `${yyyy}-${mm}-${dd}`;
        const targetStart = new Date(nowBd.getTime() + 3 * 60 * 60 * 1e3);
        const targetEnd = new Date(targetStart.getTime() + 5 * 60 * 1e3);
        const doctorMap = new Map(doctors.map((d) => [d.id, d]));
        const doctorIds = Array.from(doctorMap.keys());
        const { data: appointments, error: apptsError } = await supabase.from("appointments").select("id, patient_name, phone, email, appointment_date, appointment_time, doctor_id, status").in("doctor_id", doctorIds).eq("status", "approved").eq("appointment_date", todayStr);
        if (apptsError || !appointments || appointments.length === 0) return;
        for (const appt of appointments) {
          if (!appt.appointment_time) continue;
          const timeMatch = appt.appointment_time.match(/(\d+):(\d+)\s*(AM|PM)/i);
          if (!timeMatch) continue;
          let hours = parseInt(timeMatch[1], 10);
          const minutes = parseInt(timeMatch[2], 10);
          const ampm = timeMatch[3].toUpperCase();
          if (ampm === "PM" && hours < 12) hours += 12;
          if (ampm === "AM" && hours === 12) hours = 0;
          const apptTime = new Date(nowBd);
          apptTime.setHours(hours, minutes, 0, 0);
          if (apptTime >= targetStart && apptTime < targetEnd) {
            console.log(`Sending reminder for appointment ${appt.id}`);
            const doctor = doctorMap.get(appt.doctor_id);
            if (doctor) {
              sendReminderSms(appt, supabase, doctor).catch(console.error);
              sendReminderEmail(appt, supabase, doctor).catch(console.error);
            }
          }
        }
      } catch (err) {
        console.error("CRON Reminder check error:", err);
      }
    });
  }
  if (process.env.NODE_ENV !== "production") {
    console.log("[server] Creating Vite dev server middleware...");
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    console.log("[server] Attaching Vite middlewares...");
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  app.get("/api/test-email/:type", async (req, res) => {
    try {
      const type = req.params.type;
      const testDoctor = {
        email: "chamberrx@chamberrx.org",
        name: "Test Doctor",
        smsCredits: type === "low" ? 10 : 0
      };
      console.log(`[Test Route] Firing ${type} email to ${testDoctor.email}`);
      await sendSmsBalanceNotificationEmail(testDoctor, type);
      res.json({ success: true, message: `Fired ${type} email to ${testDoctor.email}. Check terminal logs for errors.` });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}
startServer();
//# sourceMappingURL=server.cjs.map
