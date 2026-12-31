#!/usr/bin/env python3
"""
Generate editable HTML sources and A4 PDF Marathi User Manuals for CropDoctor AI:
1. docs/manuals/CropDoctor_AI_Farmer_User_Manual_Marathi.pdf
2. docs/manuals/CropDoctor_AI_Super_Admin_User_Manual_Marathi.pdf
"""
from __future__ import annotations

import os
import subprocess
from pathlib import Path

ROOT = Path("/Users/swarajfugare/Downloads/CropDoctor-Ai")
MANUALS_DIR = ROOT / "docs" / "manuals"
SRC_DIR = MANUALS_DIR / "src"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

SRC_DIR.mkdir(parents=True, exist_ok=True)


def uri(rel_path: str) -> str:
    return (ROOT / rel_path).as_uri()


COMMON_CSS = """
@page {
  size: A4 portrait;
  margin: 21mm 16mm 20mm 16mm;
  @top-left {
    content: "CropDoctor AI — अधिकृत मराठी मार्गदर्शिका";
    font-family: "ITF Devanagari Marathi", "Kohinoor Devanagari", sans-serif;
    font-size: 8.5pt;
    color: #4b6350;
    border-bottom: 1px solid #dce7de;
    padding-bottom: 4pt;
    margin-bottom: 8pt;
  }
  @top-right {
    content: "https://farmer.refixer.in";
    font-family: -apple-system, BlinkMacSystemFont, sans-serif;
    font-size: 8.5pt;
    color: #166534;
    border-bottom: 1px solid #dce7de;
    padding-bottom: 4pt;
    margin-bottom: 8pt;
  }
  @bottom-left {
    content: "© CropDoctor AI · Digital Farm Health Record";
    font-family: -apple-system, BlinkMacSystemFont, "ITF Devanagari Marathi", sans-serif;
    font-size: 8pt;
    color: #64748b;
    border-top: 1px solid #dce7de;
    padding-top: 4pt;
  }
  @bottom-right {
    content: "पान " counter(page) " / " counter(pages);
    font-family: "ITF Devanagari Marathi", "Kohinoor Devanagari", sans-serif;
    font-size: 8.5pt;
    font-weight: 700;
    color: #14532d;
    border-top: 1px solid #dce7de;
    padding-top: 4pt;
  }
}

@page :first {
  margin: 0;
  @top-left { content: none; }
  @top-right { content: none; }
  @bottom-left { content: none; }
  @bottom-right { content: none; }
}

* { box-sizing: border-box; }

body {
  margin: 0;
  font-family: "ITF Devanagari Marathi", "Kohinoor Devanagari", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 10.6pt;
  line-height: 1.65;
  color: #111827;
  background: #ffffff;
}

.cover {
  width: 210mm;
  min-height: 297mm;
  padding: 22mm 20mm;
  background: linear-gradient(160deg, #0c361d 0%, #14532d 52%, #166534 100%);
  color: #ffffff;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  page-break-after: always;
}

.cover-badge {
  display: inline-block;
  background: rgba(132, 204, 22, 0.22);
  border: 1px solid rgba(132, 204, 22, 0.55);
  color: #ecfccb;
  padding: 5px 14px;
  border-radius: 999px;
  font-size: 9.5pt;
  font-weight: 700;
}

.cover h1 {
  font-size: 28pt;
  line-height: 1.25;
  margin: 14px 0 10px;
  color: #ffffff;
}

.cover-sub {
  font-size: 13pt;
  color: #dcfce7;
  max-width: 92%;
  line-height: 1.55;
}

.cover-hero {
  display: grid;
  grid-template-columns: 1.1fr 0.9fr;
  gap: 18px;
  align-items: center;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 18px;
  padding: 18px;
}

.cover-hero img {
  width: 100%;
  max-height: 220px;
  object-fit: contain;
  border-radius: 12px;
}

.cover-meta {
  border-top: 1px solid rgba(255, 255, 255, 0.22);
  padding-top: 14px;
  display: flex;
  justify-content: space-between;
  font-size: 9.5pt;
  color: #bbf7d0;
}

.chapter {
  page-break-before: always;
}

.chapter-banner {
  background: linear-gradient(135deg, #14532d 0%, #166534 100%);
  color: #ffffff;
  padding: 14px 18px;
  border-radius: 14px;
  margin-bottom: 14px;
}

.chapter-num {
  font-size: 9pt;
  font-weight: 700;
  color: #bef264;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.chapter-banner h2 {
  margin: 4px 0 2px;
  font-size: 18pt;
  color: #ffffff;
  line-height: 1.3;
}

.chapter-banner p {
  margin: 0;
  font-size: 9.8pt;
  color: #dcfce7;
}

h3 {
  font-size: 12.5pt;
  color: #14532d;
  margin: 14px 0 6px;
  border-left: 4px solid #16a34a;
  padding-left: 10px;
}

p { margin: 0 0 9px; }

ul, ol {
  margin: 4px 0 10px;
  padding-left: 20px;
}

li { margin-bottom: 4px; }

.card {
  background: #f7faf7;
  border: 1px solid #dce7de;
  border-radius: 12px;
  padding: 12px 14px;
  margin: 10px 0;
  break-inside: avoid;
}

.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin: 10px 0;
}

.tip {
  background: #f0fdf4;
  border-left: 4px solid #16a34a;
  border-radius: 8px;
  padding: 10px 13px;
  margin: 10px 0;
  break-inside: avoid;
}

.warn {
  background: #fffbeb;
  border-left: 4px solid #d97706;
  border-radius: 8px;
  padding: 10px 13px;
  margin: 10px 0;
  break-inside: avoid;
}

.danger {
  background: #fef2f2;
  border-left: 4px solid #dc2626;
  border-radius: 8px;
  padding: 10px 13px;
  margin: 10px 0;
  break-inside: avoid;
}

table {
  width: 100%;
  border-collapse: collapse;
  margin: 10px 0;
  font-size: 9.5pt;
  break-inside: avoid;
}

th, td {
  border: 1px solid #dce7de;
  padding: 7px 9px;
  text-align: left;
  vertical-align: top;
}

th {
  background: #eaf5ec;
  color: #14532d;
  font-weight: 700;
}

.figure {
  background: #ffffff;
  border: 1px solid #dce7de;
  border-radius: 12px;
  padding: 10px;
  margin: 10px 0;
  text-align: center;
  break-inside: avoid;
}

.figure img.phone-shot {
  max-height: 310px;
  width: auto;
  border-radius: 12px;
  border: 2px solid #14532d;
}

.figure img.wide-shot {
  width: 100%;
  max-height: 255px;
  object-fit: contain;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
}

.caption {
  font-size: 8.8pt;
  color: #4b6350;
  margin-top: 6px;
}

.step-badge {
  display: inline-block;
  width: 20px;
  height: 20px;
  line-height: 20px;
  text-align: center;
  border-radius: 50%;
  background: #14532d;
  color: #ffffff;
  font-size: 8.5pt;
  font-weight: 700;
  margin-right: 6px;
}

.toc-item {
  display: flex;
  justify-content: space-between;
  border-bottom: 1px dotted #cbd5e1;
  padding: 5px 0;
  font-size: 10pt;
}

.page-break {
  page-break-before: always;
}
"""


def build_farmer_manual_html() -> str:
    chapters = [
        ("प्रकरण १", "CropDoctor AI ची ओळख", "शेतकऱ्यांसाठी डिजिटल पीक आरोग्य नोंद व प्रामाणिक AI सहाय्यक", f"""
        <h3>CropDoctor AI म्हणजे काय?</h3>
        <p><strong>CropDoctor AI</strong> हे भारतीय शेतकऱ्यांसाठी तयार केलेले बहुभाषिक (मराठी, हिन्दी, English) Android अ‍ॅप आणि डिजिटल शेती व्यासपीठ आहे. अनेक अ‍ॅप्स फक्त एकदा पानाचा फोटो तपासून सोडून देतात; परंतु CropDoctor AI तुमच्या संपूर्ण शेताची, प्लॉटची, पिकांची, AI तपासण्यांची, खर्चाची आणि फॉलो-अपची <strong>डिजिटल आरोग्य नोंद (Digital Farm Health Record)</strong> सुरक्षित ठेवते.</p>
        <div class="grid-2">
          <div class="card">
            <strong>मुख्य उद्दिष्ट</strong>
            <ul>
              <li>पानांच्या फोटोवरून संभाव्य रोग/समस्येची प्राथमिक तपासणी करणे.</li>
              <li>शेत, प्लॉट, पीक टप्पे आणि खर्च एकाच ठिकाणी जतन करणे.</li>
              <li>कृषी तज्ज्ञांनी तपासलेला सुरक्षित सल्ला सोप्या मराठीत देणे.</li>
              <li>शेतकऱ्यांच्या डेटाची गोपनीयता व सुरक्षितता जपणे.</li>
            </ul>
          </div>
          <div class="card">
            <strong>४ महत्त्वाचे प्रश्न ज्यांची उत्तरे अ‍ॅप देते</strong>
            <ol>
              <li>पिकावर कोणता संभाव्य रोग असू शकतो?</li>
              <li>पुढे शेतात काय तपासावे?</li>
              <li>कोणती सुरक्षित व योग्य कृती करावी?</li>
              <li>वेळेनुसार पिकाच्या आरोग्यात सुधारणा होत आहे का?</li>
            </ol>
          </div>
        </div>
        <div class="figure">
          <img src="{uri('apps/web/public/images/hero-plant-3d.webp')}" style="max-height:190px; border-radius:12px;" alt="CropDoctor AI 3D" />
          <div class="caption">चित्र १.१: CropDoctor AI डिजिटल शेती आरोग्य नोंद संकल्पना</div>
        </div>
        <div class="page-break"></div>
        <h3>ॲपची प्रमुख वैशिष्ट्ये व AI तंत्रज्ञानाची भूमिका</h3>
        <table>
          <tr><th>वैशिष्ट्य</th><th>शेतकऱ्यांना होणारा फायदा</th></tr>
          <tr><td>AI Leaf Scanner</td><td>कॅमेरा किंवा गॅलरीतून पानाचा फोटो घेऊन प्राथमिक रोग तपासणी व लक्षणे समजून घेणे.</td></tr>
          <tr><td>My Farm, Plots & Crops</td><td>प्रत्येक शेत, प्लॉट आणि पिकाची पेरणी दिनांक, अवस्था व क्षेत्रफळ नोंदवणे.</td></tr>
          <tr><td>Reports, Diary & Expenses</td><td>दैनिक शेती कामे, खर्चाचा हिशोब आणि मागील तपासण्यांचा इतिहास पाहणे.</td></tr>
          <tr><td>Offline Room Storage</td><td>इंटरनेट नसतानाही अनेक नोंदी फोनमध्ये सुरक्षित राहतात व नेटवर्क आल्यावर सिंक होतात.</td></tr>
          <tr><td>मराठी / हिन्दी / English</td><td>संपूर्ण अ‍ॅप तुमच्या आवडीच्या भाषेत वापरण्याची सोय.</td></tr>
        </table>
        <div class="warn">
          <strong>प्रामाणिक सूचना:</strong> AI तपासणी ही केवळ <em>प्राथमिक मदत (Preliminary Screening)</em> आहे. ती १००% अंतिम निदान नाही. गंभीर समस्येसाठी नेहमी जवळच्या कृषी विज्ञान केंद्र (KVK) किंवा कृषी अधिकाऱ्याचा सल्ला घ्या.
        </div>
        """),

        ("प्रकरण २", "ॲप डाउनलोड आणि Installation", "अधिकृत वेबसाइटवरून सुरक्षित APK डाउनलोड व इन्स्टॉल करण्याची पद्धत", f"""
        <h3>अधिकृत वेबसाइटवरून APK कसे डाउनलोड करावे?</h3>
        <p>CropDoctor AI चे प्रमाणित Android अ‍ॅप (<code>com.cropdoctor.ai</code>, आवृत्ती <code>0.9.0-rc1</code>) नेहमी फक्त अधिकृत वेबसाइटवरूनच डाउनलोड करा.</p>
        <ol>
          <li><span class="step-badge">१</span>फोनमधील Chrome ब्राउझर उघडा आणि <strong>https://farmer.refixer.in/mr/download</strong> या पानावर जा.</li>
          <li><span class="step-badge">२</span>पानावर आवृत्ती (<code>v0.9.0-rc1</code>) व फाईल आकार तपासा आणि <strong>Download APK</strong> बटणावर टॅप करा.</li>
          <li><span class="step-badge">३</span>डाउनलोड पूर्ण झाल्यावर <code>cropdoctor-ai-v0.9.0-rc1.apk</code> फाईल उघडा.</li>
        </ol>
        <div class="figure">
          <img class="wide-shot" src="{uri('docs/manuals/assets/android/website_download_mr.png')}" alt="Website Download Page" />
          <div class="caption">चित्र २.१: अधिकृत वेबसाइटवरील मराठी Download पान (https://farmer.refixer.in/mr/download)</div>
        </div>
        <div class="page-break"></div>
        <h3>Android वर Install करणे व आवश्यक Permissions</h3>
        <ul>
          <li><strong>Install unknown apps:</strong> APK उघडल्यावर Android विचारेल तर तुमच्या ब्राउझर किंवा Files अ‍ॅपसाठी <em>"Allow from this source"</em> चालू करा आणि <strong>Install</strong> दाबा.</li>
          <li><strong>Camera Permission:</strong> पिकांच्या पानांचे फोटो काढण्यासाठी आवश्यक.</li>
          <li><strong>Notification Permission:</strong> कृषी सल्ला, फॉलो-अप आठवण व प्लॅटफॉर्म घोषणांसाठी.</li>
          <li><strong>Internet Access:</strong> AI तपासणी, लॉगिन आणि क्लाउड सिंकसाठी.</li>
        </ul>
        <table>
          <tr><th>समस्या (Error)</th><th>संभाव्य कारण व उपाय</th></tr>
          <tr><td>"App not installed / Package conflicts"</td><td>तुमच्या फोनवर आधीची Debug आवृत्ती असल्यास ती <strong>Uninstall</strong> करा आणि मग नवीन Release APK इन्स्टॉल करा.</td></tr>
          <tr><td>डाउनलोड फाईल उघडत नाही</td><td>फोनमधील <em>Files / Downloads</em> फोल्डरमधून <code>.apk</code> फाईलवर टॅप करा व ब्राउझरला Install परवानगी द्या.</td></tr>
          <tr><td>Android आवृत्ती समस्या</td><td>किमान <strong>Android 7.0 (API 24)</strong> किंवा त्यावरील फोन आवश्यक आहे.</td></tr>
        </table>
        """),

        ("प्रकरण ३", "Registration आणि Login", "नवीन खाते तयार करणे, लॉगिन, पासवर्ड रीसेट आणि लॉगआउट", f"""
        <h3>Welcome Screen वर भाषा निवडणे</h3>
        <p>अ‍ॅप पहिल्यांदा उघडल्यावर <strong>Welcome Screen</strong> दिसते. येथे तुम्ही <strong>English</strong>, <strong>हिन्दी</strong> किंवा <strong>मराठी</strong> यांपैकी भाषा निवडू शकता.</p>
        <div class="grid-2">
          <div class="figure">
            <img class="phone-shot" src="{uri('docs/manuals/assets/android/welcome.png')}" alt="Welcome Screen" />
            <div class="caption">चित्र ३.१: Welcome Screen — (१) भाषा निवडा, (२) खाते तयार करा, (३) लॉग इन</div>
          </div>
          <div class="figure">
            <img class="phone-shot" src="{uri('docs/manuals/assets/android/register.png')}" alt="Register Screen" />
            <div class="caption">चित्र ३.२: खाते तयार करा (Registration) स्क्रीन</div>
          </div>
        </div>
        <div class="page-break"></div>
        <h3>नवीन खाते तयार करणे (Registration)</h3>
        <p>सध्याच्या CropDoctor AI अ‍ॅपमध्ये नवीन शेतकरी खाते तयार करण्यासाठी कोणताही OTP प्रतीक्षा टप्पा नाही — ईमेल आणि पासवर्डद्वारे खाते त्वरित सुरू होते:</p>
        <ol>
          <li><span class="step-badge">१</span>Welcome Screen वर <strong>खाते तयार करा</strong> बटणावर टॅप करा.</li>
          <li><span class="step-badge">२</span><strong>पूर्ण नाव *</strong>, <strong>ईमेल पत्ता *</strong> आणि <strong>मोबाईल नंबर *</strong> (१० अंकी वैध भारतीय क्रमांक) भरा.</li>
          <li><span class="step-badge">३</span>किमान ८ अक्षरांचा सुरक्षित <strong>पासवर्ड *</strong> टाका आणि <strong>पासवर्डची पुष्टी करा *</strong> मध्ये तोच पासवर्ड पुन्हा लिहा.</li>
          <li><span class="step-badge">४</span><strong>खाते तयार करा</strong> दाबा — तुमचे खाते तयार होऊन थेट Home Dashboard उघडेल.</li>
        </ol>
        <h3>Login आणि Forgot Password</h3>
        <div class="grid-2">
          <div class="figure">
            <img class="phone-shot" src="{uri('docs/manuals/assets/android/login.png')}" alt="Login Screen" />
            <div class="caption">चित्र ३.३: लॉग इन स्क्रीन (ईमेल, पासवर्ड, पासवर्ड विसरलात?)</div>
          </div>
          <div class="figure">
            <img class="phone-shot" src="{uri('docs/manuals/assets/android/forgot_password.png')}" alt="Forgot Password Screen" />
            <div class="caption">चित्र ३.४: पासवर्ड विसरलात (Reset Password) स्क्रीन</div>
          </div>
        </div>
        <div class="tip">
          <strong>Logout कसे करावे?</strong> तळाशी असलेल्या <strong>प्रोफाइल (Profile)</strong> टॅबमध्ये जाऊन खालील <strong>लॉगआउट (Sign Out)</strong> बटणावर टॅप करा.
        </div>
        """),

        ("प्रकरण ४", "Farmer Profile", "शेतकरी प्रोफाइल पाहणे, माहिती भरणे आणि अपडेट करणे", """
        <h3>Profile टॅब उघडणे व माहिती पाहणे</h3>
        <p>अ‍ॅपच्या तळाशी उजव्या बाजूला असलेल्या <strong>प्रोफाइल (Profile)</strong> चिन्हावर टॅप करा. येथे तुमची वैयक्तिक माहिती आणि अ‍ॅप भाषा दिसते.</p>
        <div class="card">
          <strong>Profile मध्ये उपलब्ध माहिती व संपादन (Edit) पर्याय:</strong>
          <ul>
            <li><strong>पूर्ण नाव (Full Name):</strong> तुमचे नाव अपडेट करा.</li>
            <li><strong>मोबाईल नंबर (Mobile Number):</strong> तुमचा संपर्क क्रमांक अद्ययावत ठेवा.</li>
            <li><strong>जिल्हा आणि राज्य (District & State):</strong> अचूक हवामान माहिती व स्थानिक संदर्भासाठी जिल्हा व राज्य भरा.</li>
            <li><strong>अ‍ॅप भाषा (App Language):</strong> येथून तुम्ही मराठी, हिन्दी किंवा English निवडू शकता.</li>
            <li><strong>Save / Update Profile:</strong> बदल केल्यानंतर सेव्ह बटणावर टॅप करा.</li>
          </ul>
        </div>
        <div class="tip">
          <strong>टीप:</strong> प्रोफाइलमध्ये जिल्हा व राज्य भरल्यास डॅशबोर्डवरील हवामान माहिती अधिक उपयुक्त ठरते.
        </div>
        <div class="page-break"></div>
        <h3>Profile स्क्रीन वापरताना घ्यायची काळजी</h3>
        <ul>
          <li>तुमचा पासवर्ड किंवा खात्याची माहिती कधीही इतरांना देऊ नका.</li>
          <li>मोबाईल नंबर किंवा जिल्हा बदलल्यास ताबडतोब Profile मध्ये अपडेट करा.</li>
          <li>प्रोफाइल अपडेट करण्यासाठी इंटरनेट कनेक्शन चालू असणे आवश्यक आहे.</li>
        </ul>
        <div class="card">
          <strong>अ‍ॅपमधील ५ मुख्य तळ-टॅब (Bottom Navigation):</strong>
          <table>
            <tr><th>टॅब</th><th>मुख्य उपयोग</th></tr>
            <tr><td>होम (Home)</td><td>दैनिक सारांश, हवामान, घोषणा व जलद कृती.</td></tr>
            <tr><td>माझी शेती (My Farm)</td><td>शेत, प्लॉट आणि पिकांची नोंदणी व संपादन.</td></tr>
            <tr><td>स्कॅन (Scan)</td><td>कॅमेरा किंवा गॅलरीतून पानांची AI तपासणी.</td></tr>
            <tr><td>अहवाल (Reports)</td><td>स्कॅन इतिहास, सल्ला, डायरी, खर्च व फॉलो-अप.</td></tr>
            <tr><td>प्रोफाइल (Profile)</td><td>वैयक्तिक माहिती, भाषा बदल, नोटिफिकेशन व लॉगआउट.</td></tr>
          </table>
        </div>
        """),

        ("प्रकरण ५", "Home Dashboard", "डॅशबोर्डवरील प्रत्येक विभाग, जलद कृती आणि सूचना समजून घेणे", """
        <h3>Dashboard Overview</h3>
        <p>लॉगिन केल्यानंतर सर्वप्रथम <strong>होम डॅशबोर्ड (Home Dashboard)</strong> उघडतो. येथून तुम्हाला संपूर्ण शेतीची स्थिती एका नजरेत दिसते.</p>
        <table>
          <tr><th>डॅशबोर्ड विभाग</th><th>काय दिसते?</th></tr>
          <tr><td>स्वागत व खाते सारांश</td><td>तुमचे नाव आणि शेत, प्लॉट व तपासण्यांची संख्या.</td></tr>
          <tr><td>जलद कृती (Quick Actions)</td><td>नवीन शेत जोडणे, AI स्कॅन सुरू करणे, अहवाल पाहणे व प्रोफाइल उघडणे.</td></tr>
          <tr><td>हवामान माहिती (Weather)</td><td>तापमान, आर्द्रता आणि वाऱ्याचा वेग (इंटरनेट व स्थान उपलब्ध असल्यास).</td></tr>
          <tr><td>प्लॅटफॉर्म घोषणा (Announcements)</td><td>Super Admin ने प्रकाशित केलेल्या महत्त्वाच्या सूचना व अपडेट्स.</td></tr>
          <tr><td>महत्त्वाचा कृषी सल्ला (Advisories)</td><td>तपासलेले कृषी सल्ले आणि प्रतिबंधात्मक मार्गदर्शन.</td></tr>
          <tr><td>अलीकडील घडामोडी (Recent Activity)</td><td>तुमची शेती आणि अलीकडील AI स्कॅन अहवाल.</td></tr>
        </table>
        <div class="page-break"></div>
        <h3>Quick Actions कसे वापरावेत?</h3>
        <ol>
          <li><span class="step-badge">१</span><strong>स्कॅन करा (Scan Leaf):</strong> त्वरित Camera/Gallery उघडून पानाची तपासणी करण्यासाठी.</li>
          <li><span class="step-badge">२</span><strong>माझी शेती (My Farm):</strong> नवीन शेत, प्लॉट किंवा पीक जोडण्यासाठी.</li>
          <li><span class="step-badge">३</span><strong>अहवाल (Reports):</strong> मागील स्कॅन, डायरी, खर्च व सल्ला पाहण्यासाठी.</li>
        </ol>
        <div class="tip">
          <strong>घोषणा विस्तार (Expand):</strong> डॅशबोर्डवरील कोणत्याही प्लॅटफॉर्म घोषणेवर टॅप केल्यास तिचा संपूर्ण तपशील उघडतो.
        </div>
        """),

        ("प्रकरण ६", "My Farm (माझी शेती)", "नवीन शेत तयार करणे, क्षेत्रफळ नोंदवणे, संपादन आणि हटवणे", f"""
        <h3>नवीन Farm कसे तयार करावे?</h3>
        <p>पिकांचे अचूक रेकॉर्ड ठेवण्यासाठी प्रथम तुमचे शेत (Farm) नोंदवा.</p>
        <ol>
          <li><span class="step-badge">१</span>तळाशी असलेल्या <strong>माझी शेती (My Farm)</strong> टॅबवर टॅप करा.</li>
          <li><span class="step-badge">२</span><strong>+ नवीन शेत जोडा (Add Farm)</strong> बटण दाबा.</li>
          <li><span class="step-badge">३</span><strong>Farm Name</strong> (उदा. <em>पाटील मळा</em>), <strong>गाव / ठिकाण</strong>, <strong>जिल्हा</strong> आणि <strong>राज्य</strong> भरा.</li>
          <li><span class="step-badge">४</span><strong>Total Land Area</strong> टाका आणि एकक निवडा (उदा. <code>acre</code>, <code>hectare</code> किंवा <code>guntha</code>).</li>
          <li><span class="step-badge">५</span><strong>Save</strong> बटणावर टॅप करा.</li>
        </ol>
        <div class="figure">
          <img src="{uri('apps/web/public/images/farm-records-3d.webp')}" style="max-height:185px; border-radius:12px;" alt="Farm Records" />
          <div class="caption">चित्र ६.१: शेत, प्लॉट आणि पिकांची डिजिटल नोंद</div>
        </div>
        <div class="page-break"></div>
        <h3>Farm Edit आणि Delete करणे</h3>
        <ul>
          <li><strong>Edit:</strong> शेताच्या नावावर टॅप करून Farm Detail पानावर जा आणि Edit चिन्हाद्वारे नाव, ठिकाण किंवा क्षेत्रफळ बदला.</li>
          <li><strong>Delete:</strong> गरज नसलेले शेत काढण्यासाठी Delete पर्याय वापरून पुष्टी करा (शेत हटवण्यापूर्वी त्यातील नोंदी तपासा).</li>
        </ul>
        <div class="warn">
          <strong>मर्यादा सूचना:</strong> Super Admin ने ठरवलेल्या कमाल शेत मर्यादेपेक्षा (Max Farms per Farmer) जास्त शेत जोडता येत नाहीत.
        </div>
        """),

        ("प्रकरण ७", "Plot Management (प्लॉट व्यवस्थापन)", "शेतातील भाग (Plots) तयार करणे, संपादित करणे आणि जोडणे", """
        <h3>Plot म्हणजे काय?</h3>
        <p>एका मोठ्या शेताचे वेगवेगळे भाग किंवा गट असतात — त्यांना <strong>Plot</strong> म्हणतात (उदा. <em>विहीर जवळचा प्लॉट</em>, <em>पूर्व बाजू प्लॉट</em>). प्रत्येक प्लॉटमध्ये कोणते पीक आहे हे स्वतंत्रपणे नोंदवता येते.</p>
        <h3>नवीन Plot कसा जोडावा?</h3>
        <ol>
          <li><span class="step-badge">१</span><strong>माझी शेती</strong> मधून तुमचे संबंधित <strong>Farm</strong> निवडा.</li>
          <li><span class="step-badge">२</span><strong>+ Plot जोडा (Add Plot)</strong> बटणावर टॅप करा.</li>
          <li><span class="step-badge">३</span><strong>Plot Name</strong> आणि <strong>Plot Area</strong> भरा.</li>
          <li><span class="step-badge">४</span><strong>Save</strong> दाबा.</li>
        </ol>
        <div class="page-break"></div>
        <h3>Plot Edit आणि Delete करणे</h3>
        <ul>
          <li>Plot च्या कार्डवर टॅप करून <strong>Plot Detail Screen</strong> उघडा.</li>
          <li>येथे तुम्ही प्लॉटचे नाव व क्षेत्रफळ बदलू शकता किंवा प्लॉट हटवू शकता.</li>
          <li>प्रत्येक प्लॉटच्या आत तुम्ही एक किंवा अधिक पिके (Crops) जोडू शकता.</li>
        </ul>
        """),

        ("प्रकरण ८", "Crop Management (पीक व्यवस्थापन)", "पेरणी दिनांक, पिकाची अवस्था आणि स्थिती नोंदवणे", """
        <h3>नवीन Crop कसे जोडावे?</h3>
        <ol>
          <li><span class="step-badge">१</span>निवडलेल्या <strong>Plot</strong> च्या पानावर <strong>+ Crop जोडा (Add Crop)</strong> दाबा.</li>
          <li><span class="step-badge">२</span><strong>Crop Name</strong> (उदा. टोमॅटो, कापूस, सोयाबीन, कांदा, द्राक्षे) आणि <strong>Variety</strong> (जात) भरा.</li>
          <li><span class="step-badge">३</span><strong>Sowing Date (पेरणी दिनांक)</strong> निवडा.</li>
          <li><span class="step-badge">४</span><strong>Crop Stage (पिकाची अवस्था)</strong> निवडा — उदा. पेरणी, उगवण, वाढ, फुलोरा, फळधारणा, काढणी.</li>
          <li><span class="step-badge">५</span><strong>Crop Status</strong> (Active / Harvested) निवडून <strong>Save</strong> करा.</li>
        </ol>
        <div class="page-break"></div>
        <h3>Crop Information Edit करणे</h3>
        <p>पीक मोठे झाल्यावर त्याची अवस्था (उदा. <em>वाढ</em> वरून <em>फुलोरा</em> किंवा <em>काढणी</em>) आणि काढणी दिनांक Crop Detail पानावरून अपडेट करा. यामुळे तुमच्या पिकाची संपूर्ण जीवनचक्र नोंद (Lifecycle Record) तयार राहते.</p>
        """),

        ("प्रकरण ९", "AI Crop Disease Scanner (पानांची AI तपासणी)", "फोटो घेण्याची अचूक पद्धत, AI विश्लेषण आणि Confidence Score समजून घेणे", f"""
        <h3>पायरी-पायरीने AI Scan कसा करावा?</h3>
        <ol>
          <li><span class="step-badge">१</span>तळाशी असलेल्या <strong>स्कॅन (Scan)</strong> टॅबवर टॅप करा.</li>
          <li><span class="step-badge">२</span><strong>Camera (कॅमेरा)</strong> किंवा <strong>Gallery (गॅलरी)</strong> निवडा.</li>
          <li><span class="step-badge">३</span>रोगाची लक्षणे दिसणाऱ्या पानाचा स्पष्ट, जवळून फोटो घ्या.</li>
          <li><span class="step-badge">४</span>शक्य असल्यास संबंधित <strong>Farm</strong>, <strong>Plot</strong> आणि <strong>Crop</strong> निवडा.</li>
          <li><span class="step-badge">५</span><strong>Analyze / Scan सुरू करा</strong> बटणावर टॅप करा आणि AI विश्लेषण पूर्ण होण्याची प्रतीक्षा करा.</li>
          <li><span class="step-badge">६</span>स्क्रीनवर आलेला <strong>Result</strong>, <strong>Confidence Score</strong> आणि मार्गदर्शन काळजीपूर्वक वाचा — अहवाल आपोआप जतन (Save) होतो.</li>
        </ol>
        <div class="figure">
          <img src="{uri('apps/web/public/images/scanner-leaf-3d.webp')}" style="max-height:175px; border-radius:12px;" alt="AI Scanner" />
          <div class="caption">चित्र ९.१: स्पष्ट प्रकाशात पानाचा AI स्कॅन</div>
        </div>
        <div class="page-break"></div>
        <h3>योग्य फोटो कसा घ्यावा? (फोटो मार्गदर्शक)</h3>
        <div class="grid-2">
          <div class="tip">
            <strong>योग्य पद्धत (करा)</strong>
            <ul>
              <li>दिवसाच्या नैसर्गिक उजेडात फोटो घ्या.</li>
              <li>फक्त एक किंवा दोन प्रभावित पाने फ्रेमच्या मध्यभागी ठेवा.</li>
              <li>कॅमेरा स्थिर ठेवून फोकस स्पष्ट होऊ द्या.</li>
            </ul>
          </div>
          <div class="danger">
            <strong>टाळावयाच्या चुका (करू नका)</strong>
            <ul>
              <li>धुरकट (Blurry), हललेला किंवा अंधारातील फोटो.</li>
              <li>खूप लांबून काढलेला संपूर्ण शेताचा फोटो.</li>
              <li>पानावर तीव्र सावली किंवा पाण्याचे थेंब चमकणे.</li>
            </ul>
          </div>
        </div>
        <h3>Confidence Score व मर्यादा समजून घ्या</h3>
        <ul>
          <li><strong>High Confidence:</strong> फोटो स्पष्ट आहे आणि मॉडेलला नमुन्यात साम्य आढळले आहे — तरीही ही <em>प्राथमिक तपासणी</em> आहे.</li>
          <li><strong>Low Confidence:</strong> प्रकाशाअभावी किंवा अस्पष्ट फोटोमुळे AI खात्रीशीर नाही; कृपया पुन्हा स्वच्छ फोटो घ्या.</li>
          <li><strong>Unable to Identify / Unknown:</strong> पानाचे स्पष्ट निदान झाले नाही; त्वरित कृषी तज्ज्ञांचा सल्ला घ्या.</li>
        </ul>
        <div class="warn">
          <strong>महत्त्वाची ताकीद:</strong> चुकीचा किंवा अस्पष्ट फोटो दिल्यास चुकीचा अंदाज येऊ शकतो. AI Confidence Score म्हणजे १००% खात्री नाही. कोणतीही फवारणी करण्यापूर्वी तज्ज्ञांचा सल्ला घ्या.
        </div>
        """),

        ("प्रकरण १०", "Scan Reports आणि History", "मागील तपासण्या, अहवाल तपशील, फॉलो-अप आणि शेअरिंग", """
        <h3>Previous Scans आणि Report Details</h3>
        <p>केलेली प्रत्येक AI तपासणी <strong>Reports → Scan History</strong> मध्ये जतन राहते. कोणत्याही जुन्या अहवालावर टॅप केल्यास खालील तपशील दिसतो:</p>
        <ul>
          <li><strong>Disease Prediction:</strong> संभाव्य रोग किंवा समस्या.</li>
          <li><strong>Confidence व Model Limitations:</strong> विश्वास पातळी व प्राथमिक तपासणी सूचना.</li>
          <li><strong>Scan Date:</strong> तपासणीची तारीख व वेळ.</li>
          <li><strong>Follow-up Records:</strong> उपचार किंवा काळजी घेतल्यानंतर पिकात सुधारणा झाली का याची नोंद.</li>
          <li><strong>Share Report:</strong> सुरक्षित लिंक किंवा इमेजद्वारे कृषी तज्ज्ञांना अहवाल पाठवण्याची सोय.</li>
        </ul>
        <div class="page-break"></div>
        <h3>Follow-up Records का महत्त्वाचे आहेत?</h3>
        <p>एकाच पिकाची ७–१० दिवसांनी पुन्हा तपासणी करून Follow-up नोंदवल्यास, पीक बरे होत आहे की रोग वाढत आहे याचा अचूक इतिहास तयार होतो.</p>
        <div class="card">
          <strong>अहवाल तपासणी व फॉलो-अप कार्यपद्धती (उदाहरण):</strong>
          <ol>
            <li>पहिल्या दिवशी टोमॅटोच्या पानाचा Scan केला व प्राथमिक सूचना वाचली.</li>
            <li>कृषी तज्ज्ञांच्या सल्ल्यानुसार योग्य प्रतिबंधात्मक काळजी घेतली.</li>
            <li>७ दिवसांनंतर <strong>Follow-up</strong> मध्ये <em>Improving / Stable / Worsening</em> स्थिती नोंदवली.</li>
          </ol>
        </div>
        """),

        ("प्रकरण ११", "Agricultural Advisory (कृषी सल्ला)", "सत्यापित मार्गदर्शन, प्रतिबंधात्मक उपाय आणि सुरक्षितता", f"""
        <h3>तपासलेला कृषी सल्ला (Reviewed Advisory Content)</h3>
        <p><strong>Reports → Advisories</strong> विभागात पिकांच्या आजारांशी संबंधित लक्षणे, प्रतिबंधात्मक उपाय आणि सुरक्षित पीक काळजीची माहिती दिली जाते.</p>
        <div class="figure">
          <img src="{uri('apps/web/public/images/disease-botanical-3d.webp')}" style="max-height:175px; border-radius:12px;" alt="Disease Library" />
          <div class="caption">चित्र ११.१: CropDoctor AI रोग ज्ञान व कृषी सल्ला</div>
        </div>
        <div class="page-break"></div>
        <h3>सल्ला वाचताना व वापरताना घ्यायची काळजी</h3>
        <div class="warn">
          <strong>AI अंदाज आणि Verified Advisory मधील फरक:</strong><br/>
          AI Scan फक्त प्राथमिक संकेत देतो, तर <em>Verified Advisory</em> हे कृषी संदर्भांवरून तपासलेले सामान्य मार्गदर्शन आहे. अ‍ॅप स्वतःहून कोणत्याही रासायनिक कीटकनाशकाचे अप्रमाणित डोस सुचवत नाही.
        </div>
        <ul>
          <li>रोगाची लक्षणे (Symptoms) प्रत्यक्ष शेतातील पानांशी जुळवून पहा.</li>
          <li>प्रतिबंधात्मक स्वच्छता, पाणी व्यवस्थापन व पिकांचे अंतर पाळा.</li>
        </ul>
        """),

        ("प्रकरण १२", "Farming Diary आणि Expenses", "दैनिक शेती नोंदी, खर्च व्यवस्थापन आणि सद्य मर्यादा", """
        <h3>Farming Diary (शेती डायरी)</h3>
        <p><strong>Reports → Diary</strong> मध्ये तुम्ही दररोजची कामे (पेरणी, खत देणे, पाणी देणे, निंदणी, फवारणी) तारीख व टीप (Notes) सह नोंदवू शकता.</p>
        <table>
          <tr><th>नोंद प्रकार</th><th>उदाहरण टीप</th></tr>
          <tr><td>खत व्यवस्थापन</td><td>युरिया व डीएपी पहिली मात्रा — प्लॉट १</td></tr>
          <tr><td>सिंचन</td><td>ठिबक सिंचन २ तास सुरू ठेवले</td></tr>
          <tr><td>निंदणी / मशागत</td><td>मजूर खर्चासह तण नियंत्रण पूर्ण</td></tr>
        </table>
        <div class="page-break"></div>
        <h3>Expenses (खर्च नोंद)</h3>
        <p><strong>Reports → Expenses</strong> मध्ये बियाणे, खते, मजुरी, सिंचन किंवा वाहतूक यांचा खर्च रुपयांत (INR) नोंदवता येतो. सर्व नोंदी शेतानुसार फिल्टर करता येतात.</p>
        <div class="card">
          <strong>सद्य मर्यादा:</strong> आर्थिक उत्पन्न नोंदी व प्रगत कॅलेंडर सारांश शेतात केलेल्या अचूक नोंदींवर अवलंबून असतात. नियमित डायरी व खर्च नोंदवल्यास अचूक आकडेवारी मिळते.
        </div>
        """),

        ("प्रकरण १३", "Weather आणि Smart Farm Intelligence", "हवामान अंदाज, पीक सारांश आणि स्मार्ट शिफारसी", """
        <h3>Weather व Farm Intelligence</h3>
        <p>डॅशबोर्ड व Reports विभागातील <strong>Smart Intelligence</strong> पिकांची सद्य संख्या, शेत क्षेत्रफळ सारांश, हवामान स्थिती (तापमान, आर्द्रता, वारा) आणि पिकाच्या अवस्थेनुसार काळजीच्या सूचना दाखवते.</p>
        <div class="page-break"></div>
        <h3>हवामान माहितीचा प्रत्यक्ष शेतीतील उपयोग</h3>
        <ul>
          <li>जास्त आर्द्रता असल्यास बुरशीजन्य रोगांची शक्यता वाढते — पानांची नियमित तपासणी करा.</li>
          <li>वेगवान वारा असल्यास फवारणी टाळणे सुरक्षित ठरते.</li>
        </ul>
        <div class="warn">
          <strong>नेटवर्क व स्थान अवलंबित्व:</strong> हवामान माहिती मिळवण्यासाठी सक्रिय इंटरनेट कनेक्शन आणि तुमच्या शेताचा/प्रोफाइलचा जिल्हा किंवा स्थान तपशील असणे आवश्यक आहे.
        </div>
        """),

        ("प्रकरण १४", "Offline Usage (इंटरनेटशिवाय वापर)", "ऑफलाइन डेटा नोंदणी, Pending Sync आणि नेटवर्क आल्यानंतर सिंक", """
        <h3>इंटरनेट नसताना काय काम करते आणि काय नाही?</h3>
        <table>
          <tr><th>ऑफलाइन (Internet शिवाय) उपलब्ध</th><th>लाइव्ह Internet आवश्यक</th></tr>
          <tr><td>आधी डाउनलोड केलेले शेत, प्लॉट, पीक पाहणे</td><td>नवीन Login किंवा Registration</td></tr>
          <tr><td>Farming Diary, Expenses व Follow-up नोंदवणे</td><td>AI Crop Leaf Scan (Gemini AI)</td></tr>
          <tr><td>मागील सेव्ह केलेले अहवाल पाहणे</td><td>ताजे हवामान (Weather) व नवीन घोषणा</td></tr>
        </table>
        <div class="page-break"></div>
        <h3>Synchronization व Retry प्रक्रिया</h3>
        <p>ऑफलाइन नोंदवलेला डेटा फोनमधील सुरक्षित <strong>Room Database</strong> मध्ये साठवला जातो. इंटरनेट पुन्हा सुरू झाल्यावर <strong>WorkManager</strong> पार्श्वभूमीत (Background मध्ये) तो डेटा सर्व्हरशी सिंक करतो. नेटवर्क तुटल्यास तात्पुरती अडचण येऊ शकते; इंटरनेट स्थिर झाल्यावर अ‍ॅप आपोआप पुन्हा प्रयत्न (Retry) करते.</p>
        """),

        ("प्रकरण १५", "Language Settings (भाषा बदलणे)", "मराठी, हिन्दी आणि English मधील सहज बदल", """
        <h3>अ‍ॅपची भाषा कशी बदलावी?</h3>
        <ol>
          <li><span class="step-badge">१</span>प्रथमच अ‍ॅप उघडताना <strong>Welcome Screen</strong> वर <strong>मराठी</strong>, <strong>हिन्दी</strong> किंवा <strong>English</strong> निवडा.</li>
          <li><span class="step-badge">२</span>लॉगिन केल्यानंतर भाषा बदलण्यासाठी <strong>प्रोफाइल (Profile)</strong> टॅबमध्ये जाऊन <strong>Language</strong> पर्याय बदला.</li>
        </ol>
        <div class="tip">
          भाषा बदलताच अ‍ॅपचे मुख्य मेनू, बटणे आणि उपलब्ध मराठी/हिन्दी कृषी सल्ले निवडलेल्या भाषेत दिसू लागतात.
        </div>
        """),

        ("प्रकरण १६", "Notifications (सूचना व परवानगी)", "पुश नोटिफिकेशन्स, आठवणी आणि सेटिंग्ज", f"""
        <h3>Notification परवानगी व प्रकार</h3>
        <p>CropDoctor AI महत्त्वाचे कृषी सल्ले, फॉलो-अप आठवणी आणि प्लॅटफॉर्म घोषणा पाठवण्यासाठी <strong>Firebase Cloud Messaging (FCM)</strong> वापरते.</p>
        <div class="figure">
          <img class="phone-shot" src="{uri('docs/manuals/assets/android/notification_permission.png')}" alt="Notification Permission" />
          <div class="caption">चित्र १६.१: Android वर Notification परवानगी (Allow दाबा)</div>
        </div>
        <p>तुम्ही Profile मधील Notification Preferences मधून <em>Advisories</em>, <em>Scan Updates</em>, <em>Weather Alerts</em> आणि <em>Announcements</em> स्वतंत्रपणे चालू किंवा बंद करू शकता.</p>
        """),

        ("प्रकरण १७", "वारंवार विचारले जाणारे प्रश्न (FAQ)", "सामान्य अडचणी आणि त्यांचे तात्काळ उपाय", """
        <table>
          <tr><th>प्रश्न</th><th>उपाय</th></tr>
          <tr><td>Login होत नाही, काय करावे?</td><td>तुमचा ईमेल आणि पासवर्ड तपासा, इंटरनेट चालू असल्याची खात्री करा आणि पुन्हा प्रयत्न करा.</td></tr>
          <tr><td>Password विसरलो तर?</td><td>Login स्क्रीनवरील <strong>पासवर्ड विसरलात?</strong> वर टॅप करून तुमचा ईमेल टाका व रीसेट लिंक तपासा.</td></tr>
          <tr><td>OTP येत नाही / OTP विचारत नाही?</td><td>सध्याच्या Android आवृत्तीत खाते तयार करताना किंवा लॉगिनसाठी OTP ची आवश्यकता नाही; थेट ईमेल व पासवर्डने प्रवेश मिळतो.</td></tr>
          <tr><td>Farm Save होत नाही?</td><td>सर्व अनिवार्य रकाने (Farm Name, Land Area) भरले आहेत का ते तपासा; तसेच कमाल शेत मर्यादा पूर्ण झाली नसल्याची खात्री करा.</td></tr>
          <tr><td>Scan होत नाही?</td><td>इंटरनेट चालू आहे का, Camera परवानगी दिली आहे का आणि Admin कडून AI Scanner तात्पुरता बंद तर नाही ना ते तपासा.</td></tr>
          <tr><td>Internet नसल्यास काय करावे?</td><td>तुम्ही डायरी, खर्च आणि जुनी माहिती ऑफलाइन पाहू/नोंदवू शकता; इंटरनेट आल्यावर डेटा आपोआप सिंक होईल.</td></tr>
          <tr><td>Report किंवा Profile माहिती दिसत नाही?</td><td>स्क्रीन खाली ओढून Refresh करा किंवा इंटरनेट चालू ठेवून अ‍ॅप पुन्हा उघडा.</td></tr>
          <tr><td>App बंद पडल्यास काय करावे?</td><td>अ‍ॅप बंद करून पुन्हा उघडा; समस्या राहिल्यास अधिकृत वेबसाइटवरून नवीनतम APK अपडेट करा.</td></tr>
        </table>
        """),

        ("प्रकरण १८", "महत्त्वाची सुरक्षा व Disclaimer", "जबाबदार वापर आणि डेटा सुरक्षितता", """
        <div class="danger">
          <strong>अस्वीकरण (Important Disclaimer):</strong>
          <ul>
            <li>AI द्वारे मिळालेला निष्कर्ष हा केवळ <strong>प्राथमिक अंदाज</strong> आहे, अंतिम कृषी निदान नाही.</li>
            <li><strong>Low Confidence</strong> निकाल कधीही खात्रीशीर मानू नका.</li>
            <li>गंभीर पीक आजारांसाठी नेहमी प्रमाणित कृषी तज्ज्ञ किंवा KVK केंद्राचा सल्ला घ्या.</li>
            <li>कोणतेही कीटकनाशक किंवा औषध वापरण्यापूर्वी उत्पादनाच्या लेबलवरील अधिकृत सूचना वाचा.</li>
          </ul>
        </div>
        <div class="card">
          <strong>खाते सुरक्षा नियम:</strong>
          <ul>
            <li>तुमचा पासवर्ड किंवा खात्याची माहिती कधीही इतरांशी शेअर करू नका.</li>
            <li>सार्वजनिक किंवा इतरांच्या फोनवर लॉगिन केल्यास काम झाल्यावर नक्की <strong>Logout</strong> करा.</li>
          </ul>
        </div>
        """),

        ("प्रकरण १९", "मदत आणि संपर्क (Help & Support)", "अधिकृत मदत केंद्रे व संपर्क माहिती", """
        <div class="card">
          <strong>CropDoctor AI अधिकृत संपर्क तपशील:</strong>
          <ul>
            <li><strong>अधिकृत वेबसाइट:</strong> https://farmer.refixer.in</li>
            <li><strong>अ‍ॅप डाउनलोड पान:</strong> https://farmer.refixer.in/mr/download</li>
            <li><strong>ऑनलाइन संपर्क फॉर्म:</strong> https://farmer.refixer.in/mr/contact</li>
            <li><strong>सपोर्ट ईमेल:</strong> update@refixer.in</li>
            <li><strong>Android Package ID:</strong> <code>com.cropdoctor.ai</code></li>
          </ul>
        </div>
        <p>संपर्क साधताना शक्य असल्यास तुमचा नोंदणीकृत ईमेल, फोन मॉडेल आणि समस्येचा थोडक्यात तपशील लिहा जेणेकरून लवकर मदत मिळेल.</p>
        <div class="page-break"></div>
        <h3>त्वरित संदर्भ (Admin Quick Reference)</h3>
        <table>
          <tr><th>कार्य</th><th>नेव्हिगेशन मार्ग</th></tr>
          <tr><td>नवीन APK प्रकाशित करणे</td><td>Settings → Android App &amp; APK → Upload &amp; Publish APK</td></tr>
          <tr><td>घोषणा प्रकाशित करणे</td><td>Announcements → + New Announcement → Publish</td></tr>
          <tr><td>स्कॅन पुनरावलोकन</td><td>Scan Reports → स्कॅन निवडा → Review Status अपडेट करा</td></tr>
          <tr><td>Maintenance Mode</td><td>Settings → Maintenance → Save Changes (Confirm करा)</td></tr>
        </table>
        """),
    ]

    toc_html = "".join(
        f'<div class="toc-item"><span><strong>{num}:</strong> {title}</span><span>{sub[:45]}…</span></div>'
        for num, title, sub, _ in chapters
    )

    chapters_html = ""
    for num, title, sub, body in chapters:
        chapters_html += f"""
        <section class="chapter">
          <div class="chapter-banner">
            <div class="chapter-num">{num}</div>
            <h2>{title}</h2>
            <p>{sub}</p>
          </div>
          {body}
        </section>
        """

    return f"""<!DOCTYPE html>
<html lang="mr">
<head>
  <meta charset="UTF-8" />
  <title>CropDoctor AI — शेतकरी वापरकर्ता मार्गदर्शिका</title>
  <style>{COMMON_CSS}</style>
</head>
<body>
  <div class="cover">
    <div>
      <img src="{uri('docs/branding/dark/cropdoctor-logo-dark-512w.png')}" style="height:56px;" alt="CropDoctor AI Logo" />
      <div style="margin-top:26px;">
        <span class="cover-badge">अधिकृत शेतकरी मार्गदर्शिका · आवृत्ती 0.9.0-rc1</span>
        <h1>CropDoctor AI<br/>शेतकरी वापरकर्ता मार्गदर्शिका</h1>
        <p class="cover-sub">Android अ‍ॅप डाउनलोड, नोंदणी, शेत-प्लॉट-पीक व्यवस्थापन, AI पानांची तपासणी, अहवाल, ऑफलाइन वापर आणि सुरक्षित शेती निर्णयांसाठी संपूर्ण मराठी पुस्तिका.</p>
      </div>
    </div>

    <div class="cover-hero">
      <div>
        <div style="font-size:11pt; font-weight:700; color:#bef264; margin-bottom:6px;">या मार्गदर्शिकेत समाविष्ट:</div>
        <ul style="margin:0; padding-left:18px; font-size:9.8pt; color:#ecfdf5;">
          <li>अ‍ॅप डाउनलोड व सुरक्षित Installation</li>
          <li>Account Registration, Login व Profile</li>
          <li>My Farm, Plot आणि Crop व्यवस्थापन</li>
          <li>AI Crop Scanner (योग्य फोटो व Confidence अर्थ)</li>
          <li>Reports, Diary, Expenses, Weather व Offline Sync</li>
          <li>FAQ, सुरक्षा सूचना व मदत संपर्क</li>
        </ul>
      </div>
      <img src="{uri('apps/web/public/screenshots/android-welcome.png')}" alt="CropDoctor AI App" />
    </div>

    <div class="cover-meta">
      <span>वेबसाइट: https://farmer.refixer.in</span>
      <span>भाषा: मराठी (Devanagari)</span>
      <span>Package: com.cropdoctor.ai</span>
    </div>
  </div>

  <section class="chapter">
    <div class="chapter-banner">
      <div class="chapter-num">अनुक्रमणिका (Table of Contents)</div>
      <h2>पुस्तिकेची रचना — १९ प्रकरणे</h2>
      <p>शेतकऱ्यांच्या सोयीसाठी सोप्या मराठी भाषेत प्रत्येक टप्प्याचे सविस्तर मार्गदर्शन</p>
    </div>
    {toc_html}
  </section>

  {chapters_html}
</body>
</html>
"""


def build_admin_manual_html() -> str:
    chapters = [
        ("प्रकरण १", "CropDoctor AI Admin Panel परिचय", "संपूर्ण इकोसिस्टम आणि Super Admin ची जबाबदारी", f"""
        <h3>CropDoctor AI इकोसिस्टम</h3>
        <p><strong>CropDoctor AI</strong> मध्ये चार प्रमुख घटक एकत्र काम करतात: (१) शेतकरी Android अ‍ॅप (<code>com.cropdoctor.ai</code>), (२) बहुभाषिक सार्वजनिक वेबसाइट (<code>https://farmer.refixer.in</code>), (३) Fastify Node.js API आणि AI सर्व्हिस, आणि (४) <strong>Super Admin Command Center</strong> (<code>apps/admin</code>).</p>
        <div class="card">
          <strong>Super Admin ची प्रमुख भूमिका:</strong>
          <ul>
            <li>शेतकरी, शेत, प्लॉट, पिके आणि AI स्कॅन अहवालांचे निरीक्षण करणे.</li>
            <li>रोग ज्ञान संग्रह (Disease Knowledge), कृषी सल्ला (Advisories), ब्लॉग आणि प्लॅटफॉर्म घोषणा प्रकाशित करणे.</li>
            <li>Push Notifications व Contact Messages व्यवस्थापित करणे.</li>
            <li>Platform Settings Control Center मधून सुरक्षित नियंत्रण व Audit Logs तपासणे.</li>
          </ul>
        </div>
        <div class="page-break"></div>
        <h3>तांत्रिक रचना व डेटा प्रवाह (System Architecture)</h3>
        <table>
          <tr><th>घटक</th><th>भूमिका</th></tr>
          <tr><td>Android App + Website</td><td>शेतकरी नोंदी, AI स्कॅन, घोषणा व APK डाउनलोड.</td></tr>
          <tr><td>Super Admin Panel (Next.js)</td><td>डॅशबोर्ड, विश्लेषण, पुनरावलोकन, प्रकाशन आणि प्लॅटफॉर्म सेटिंग्ज.</td></tr>
          <tr><td>Fastify 5 API (Node.js)</td><td>JWT + Super Admin पडताळणी, दर नियंत्रण (Rate Limiting) व Gemini AI एकत्रीकरण.</td></tr>
          <tr><td>Supabase PostgreSQL + RLS</td><td>सर्व १४+ टेबल्सवर Row-Level Security व सुरक्षित डेटा साठवणूक.</td></tr>
        </table>
        <div class="page-break"></div>
        <h3>Admin जबाबदारी व डेटा गोपनीयता</h3>
        <p>Super Admin ला सर्व प्लॅटफॉर्म नोंदी पाहण्याचे अधिकार असल्यामुळे शेतकऱ्यांची वैयक्तिक माहिती, मोबाईल क्रमांक आणि ईमेल कधीही अनावश्यक Export किंवा शेअर करू नयेत.</p>
        """),

        ("प्रकरण २", "Admin Login आणि Security", "Admin Panel मध्ये सुरक्षित प्रवेश आणि खाते संरक्षण", f"""
        <h3>Admin Login प्रक्रिया</h3>
        <ol>
          <li><span class="step-badge">१</span>ब्राउझरमध्ये <strong>https://farmer.refixer.in/login</strong> उघडा.</li>
          <li><span class="step-badge">२</span>तुमचा अधिकृत Super Admin <strong>Email</strong> आणि <strong>Password</strong> टाका.</li>
          <li><span class="step-badge">३</span>सर्व्हर <code>GET /api/v1/admin/me</code> द्वारे <code>role = 'super_admin'</code> आणि <code>is_active = true</code> तपासतो; सामान्य शेतकरी खात्यांना प्रवेश नाकारला जातो (HTTP 403).</li>
        </ol>
        <div class="figure">
          <img class="wide-shot" src="{uri('docs/manuals/assets/admin/admin_login.png')}" alt="Admin Login" />
          <div class="caption">चित्र २.१: Super Admin Login पान (https://farmer.refixer.in/login)</div>
        </div>
        <div class="danger">
          <strong>सुरक्षा चेतावणी:</strong> कधीही Service-Role Keys, Gemini API Keys किंवा Admin पासवर्ड स्क्रीनशॉट, चॅट किंवा दस्तऐवजांमध्ये उघड करू नका. काम पूर्ण झाल्यावर नेहमी Logout करा.
        </div>
        """),

        ("प्रकरण ३", "Dashboard Overview", "KPI कार्ड्स, अलीकडील आलेख आणि डेटा वाचन", """
        <h3>मुख्य Dashboard घटक</h3>
        <ul>
          <li><strong>KPI Cards:</strong> Total Farmers, Total Farms, Total Plots, Total Crops, Total Scans, Pending Scan Reviews, Published Diseases, Approved Advisories.</li>
          <li><strong>Recent Scan Activity (Daily):</strong> मागील १४ दिवसांतील दैनंदिन स्कॅन आलेख.</li>
          <li><strong>Farmer Registrations (Daily):</strong> दैनंदिन नवीन शेतकरी नोंदणी आलेख.</li>
          <li><strong>Scan Review Distribution:</strong> <code>unreviewed</code>, <code>pending_review</code>, <code>reviewed</code>, <code>flagged</code> यांचे विभाजन.</li>
          <li><strong>AI Health Check:</strong> Gemini AI सर्व्हिस ऑनलाइन आहे का हे तपासण्याचे बटण.</li>
        </ul>
        <div class="page-break"></div>
        <h3>डेटा चुकीचा वाचला जाऊ नये म्हणून काळजी</h3>
        <p>काही दिवसांत शून्य (0) स्कॅन असल्यास ते सिस्टीम बिघाडाचे लक्षण नसून त्या दिवशी वापरकर्त्यांनी स्कॅन न केल्याचे दर्शवते. प्रत्येक कार्ड थेट Supabase PostgreSQL मधून वास्तविक आकडे दाखवते.</p>
        """),

        ("प्रकरण ४", "Analytics and Reports", "सखोल आलेख, तारीख फिल्टर आणि CSV Export", """
        <h3>Analytics विभागातील मुख्य आलेख (<code>/analytics</code>)</h3>
        <table>
          <tr><th>आलेख / घटक</th><th>अर्थ व वापर</th></tr>
          <tr><td>Scan Activity Trend &amp; Scans by Day</td><td>निवडलेल्या कालावधीतील स्कॅन वाढ किंवा घट समजून घेणे.</td></tr>
          <tr><td>Farmer Registration Trend</td><td>नवीन शेतकरी जोडण्याचा वेग मोजणे.</td></tr>
          <tr><td>Review Status &amp; AI Confidence Donut</td><td>High (80%+), Medium (60–79%), Low (&lt;60%) विश्वास पातळीचे प्रमाण पाहणे.</td></tr>
          <tr><td>Monthly Expenses (INR)</td><td>महिनानिहाय नोंदवलेला एकूण शेती खर्च.</td></tr>
          <tr><td>Top Predicted Issues &amp; Top Crops</td><td>सर्वाधिक तपासलेले रोग आणि पिके.</td></tr>
        </table>
        <div class="tip">
          <strong>CSV Exports:</strong> Farmers, Farms आणि Scans डेटा CSV स्वरूपात डाउनलोड करता येतो; प्रत्येक Export ची नोंद <code>admin_audit_log</code> मध्ये जतन होते.
        </div>
        """),

        ("प्रकरण ५", "Farmer Management", "शेतकरी यादी, तपशील तपासणी आणि खाते नियंत्रण", """
        <h3>Farmers विभाग (<code>/farmers</code> आणि <code>/farmers/[id]</code>)</h3>
        <p>येथे नोंदणीकृत शेतकऱ्यांची यादी, शोध (Search), भाषा/जिल्हा फिल्टर आणि वैयक्तिक तपशील पान उपलब्ध आहे.</p>
        <ul>
          <li>शेतकऱ्याचे प्रोफाइल, नोंदवलेली शेते (Farms), प्लॉट्स, पिके आणि स्कॅन इतिहास पाहता येतो.</li>
          <li><strong>Account Activation / Suspension:</strong> संशयास्पद किंवा नियमभंग करणाऱ्या खात्यांवर Super Admin कारवाई करू शकतो.</li>
        </ul>
        <div class="warn">
          <strong>ताकीद:</strong> कोणत्याही शेतकऱ्याचे खाते Suspend करण्यापूर्वी कारण तपासा; अन्यथा संबंधित शेतकऱ्याचा अ‍ॅप प्रवेश तात्काळ बंद होतो.
        </div>
        """),

        ("प्रकरण ६", "Farm Management", "शेतांची यादी, मालकी आणि तपशील तपासणी", """
        <h3>Farms विभाग (<code>/farms</code> आणि <code>/farms/[id]</code>)</h3>
        <p>सर्व शेतकऱ्यांनी नोंदवलेली शेते, गाव/जिल्हा/राज्य, एकूण क्षेत्रफळ आणि संबंधित प्लॉट्स येथे पाहता येतात. नाव किंवा राज्यानुसार शोध व फिल्टर उपलब्ध आहेत.</p>
        <div class="page-break"></div>
        <h3>शेत तपासणी (Inspection SOP)</h3>
        <ul>
          <li>शेतकऱ्याने भरलेले क्षेत्रफळ व एकक (<code>acre</code> / <code>hectare</code> / <code>guntha</code>) योग्य आहे का ते पहा.</li>
          <li>कोणत्याही शेतावर क्लिक करून त्यातील सर्व प्लॉट्स व पिके पाहता येतात.</li>
        </ul>
        """),

        ("प्रकरण ७", "Plot Management", "प्लॉट यादी, शेत जोडणी आणि क्षेत्रफळ तपासणी", """
        <h3>Plots विभाग (<code>/plots</code>)</h3>
        <p>प्रत्येक शेतातील नोंदवलेले प्लॉट्स, त्यांचे नाव, क्षेत्रफळ आणि संबंधित शेतकरी येथे तपासता येतात.</p>
        <div class="page-break"></div>
        <h3>प्लॉट व शेत संबंध पडताळणी</h3>
        <p>प्रत्येक प्लॉट एका वैध शेताशी (<code>farm_id</code>) जोडलेला असतो. प्लॉट क्षेत्रफळ व शेतकरी मालकी तपासून अहवाल अचूकता राखता येते.</p>
        """),

        ("प्रकरण ८", "Crop Management", "पिकांची अवस्था, पेरणी दिनांक आणि स्थिती पुनरावलोकन", """
        <h3>Crops विभाग (<code>/crops</code>)</h3>
        <p>शेतकऱ्यांनी जोडलेली सर्व पिके, जात, पेरणी दिनांक, सध्याचा Growth Stage आणि Status (<code>active</code> / <code>harvested</code>) येथे तपासता येतात.</p>
        <div class="page-break"></div>
        <h3>पीक डेटा पुनरावलोकन</h3>
        <p>सक्रिय पिकांची संख्या व काढणी झालेल्या पिकांची स्थिती Analytics मधील <em>Top Registered Crops</em> आणि <em>Farm Lifecycle</em> आकडेवारीशी जोडलेली असते.</p>
        """),

        ("प्रकरण ९", "AI Scan Management and Review", "स्कॅन प्रतिमा तपासणी, Review Status आणि अंतर्गत नोंदी", """
        <h3>Scan Reports विभाग (<code>/scans</code> आणि <code>/scans/[id]</code>)</h3>
        <ol>
          <li><span class="step-badge">१</span>यादीतून कोणताही स्कॅन उघडून अपलोड केलेला पानाचा फोटो तपासा.</li>
          <li><span class="step-badge">२</span><strong>Predicted Issue</strong>, <strong>Confidence Score</strong>, <strong>Low-Confidence Flag</strong> आणि वापरकर्त्याचा अभिप्राय (Feedback) वाचा.</li>
          <li><span class="step-badge">३</span><strong>Review Status</strong> (<code>pending_review</code>, <code>reviewed</code>, <code>flagged</code>) निवडा आणि <strong>Admin Notes</strong> जोडा.</li>
        </ol>
        <div class="page-break"></div>
        <h3>संशयास्पद किंवा अस्पष्ट स्कॅन कसे ओळखावेत?</h3>
        <ul>
          <li>धुरकट फोटो, पानाऐवजी इतर वस्तू किंवा खूप कमी Confidence असलेले स्कॅन <code>flagged</code> किंवा <code>pending_review</code> मध्ये ठेवा.</li>
          <li><strong>महत्त्वाचे:</strong> Admin पॅनेल AI मॉडेलचा मूळ अंदाज बदलत नाही; ते केवळ पुनरावलोकन स्थिती व तज्ज्ञ टीप नोंदवते.</li>
        </ul>
        """),

        ("प्रकरण १०", "AI Monitoring", "AI Provider Health, Latency आणि Low-Confidence दर", """
        <h3>AI Inference Monitoring</h3>
        <p><code>/analytics</code> व <code>/settings</code> मध्ये Gemini AI सेवा स्थिती दिसते: <strong>Scans (24h / 7d)</strong>, <strong>Low-Confidence Rate (%)</strong>, <strong>Active Model</strong>, <strong>Reachable</strong> स्थिती आणि <strong>Latency (ms)</strong>.</p>
        <div class="page-break"></div>
        <h3>AI Outage तपासणी SOP</h3>
        <div class="danger">
          <strong>Outage ओळखणे:</strong> जर Provider Status <em>Offline</em> दाखवत असेल किंवा Scan त्रुटी वाढल्या असतील, तर तात्काळ Settings → AI मधून निदान तपासा आणि सर्व्हरवरील <code>GEMINI_API_KEY</code> वैधता पडताळा.
        </div>
        """),

        ("प्रकरण ११", "Disease Knowledge Management", "रोग ज्ञान नोंदी जोडणे, भाषांतर आणि प्रकाशन", """
        <h3>Disease Knowledge (<code>/diseases</code>)</h3>
        <p>शेतकऱ्यांच्या वेबसाइट व अ‍ॅपसाठी प्रमाणित रोग माहिती येथे तयार केली जाते:</p>
        <ul>
          <li>पीक नाव, रोगाचे नाव, लक्षणे (Symptoms), प्रतिबंध (Prevention) आणि सविस्तर सल्ला.</li>
          <li><strong>मराठी, हिन्दी, English</strong> भाषांसाठी स्वतंत्र नोंदी व प्रकाशन नियंत्रण.</li>
        </ul>
        <div class="page-break"></div>
        <h3>प्रकाशन गुणवत्ता नियम</h3>
        <p>प्रत्येक रोग माहिती प्रकाशित करण्यापूर्वी पिकाचे नाव, लक्षणे आणि प्रतिबंधात्मक उपाय कृषीदृष्ट्या अचूक असल्याची खात्री करा.</p>
        """),

        ("प्रकरण १२", "Advisory Management", "कृषी सल्ले तयार करणे, तपासणी आणि प्रकाशन", """
        <h3>Advisories विभाग (<code>/advisories</code>)</h3>
        <p>पिकांनुसार रोग-संबंधित सुरक्षित मार्गदर्शन, प्रतिबंध व सुरक्षा सूचना (Safety Notes) येथे लिहून प्रकाशित करता येतात. केवळ तज्ज्ञांनी तपासलेले सल्लेच <em>Approved / Published</em> करा.</p>
        <div class="page-break"></div>
        <h3>जुने सल्ले अद्ययावत ठेवणे</h3>
        <p>हंगामानुसार (खरीप / रब्बी) जुने सल्ले तपासून कालबाह्य माहिती सुधारणे आवश्यक आहे.</p>
        """),

        ("प्रकरण १३", "Blog and Website Content Management", "लेख तयार करणे, SEO शीर्षक आणि प्रकाशन", """
        <h3>Blogs विभाग (<code>/content</code>)</h3>
        <p>सार्वजनिक वेबसाइटवरील लेख (Blogs) येथे लिहिले जातात. Title, Slug, Summary, Body, Cover Image, Language, SEO Title आणि Meta Description भरून Draft किंवा Published स्थितीत सेव्ह करा.</p>
        <div class="page-break"></div>
        <h3>SEO व बहुभाषिक प्रकाशन</h3>
        <p>मराठी, हिन्दी आणि इंग्रजी वाचकांसाठी स्वतंत्र Slug व Meta Description ठेवल्यास वेबसाइटवरील शोध (SEO) कामगिरी सुधारते.</p>
        """),

        ("प्रकरण १४", "Announcement Management (घोषणा व्यवस्थापन)", "घोषणा तयार करणे, शेड्युल करणे, प्रकाशन आणि Push Notification", """
        <h3>Announcement Workflow (<code>/announcements</code>)</h3>
        <ol>
          <li><span class="step-badge">१</span><strong>+ New Announcement</strong> बटणावर क्लिक करा.</li>
          <li><span class="step-badge">२</span><strong>Title</strong> भरा (URL <strong>Slug</strong> आपोआप तयार होतो किंवा हवा तसा बदलता येतो).</li>
          <li><span class="step-badge">३</span><strong>Short Description</strong>, <strong>Full Description</strong>, <strong>Category</strong>, <strong>Language</strong> (mr/hi/en) आणि <strong>Priority</strong> निवडा.</li>
          <li><span class="step-badge">४</span>आवश्यक असल्यास <strong>Start Date / End Date</strong> (Schedule) आणि <strong>Featured Image / CTA URL</strong> भरा.</li>
          <li><span class="step-badge">५</span><strong>Status</strong> मध्ये <em>Draft</em> किंवा <em>Published</em> निवडा. प्रकाशित करताना हवे असल्यास <em>"Also send Android Push Notification (FCM)"</em> चेक करा.</li>
        </ol>
        <div class="page-break"></div>
        <h3>स्थितीमधील अचूक फरक समजून घ्या</h3>
        <table>
          <tr><th>स्थिती</th><th>अर्थ</th></tr>
          <tr><td><strong>Draft / Archived</strong></td><td>फक्त Admin ला दिसते; वेबसाइट किंवा Android अ‍ॅपवर दिसत नाही.</td></tr>
          <tr><td><strong>Published</strong></td><td>वेबसाइट आणि Android Farmer Dashboard वर (सक्रिय तारखेनुसार) लगेच दिसते.</td></tr>
          <tr><td><strong>Push Queued / Delivered / Failed</strong></td><td>FCM कडून मिळालेली वास्तविक डिलिव्हरी आकडेवारी — घोषणा Published होणे आणि FCM Push पोहोचणे या दोन वेगळ्या क्रिया आहेत.</td></tr>
        </table>
        """),

        ("प्रकरण १५", "Notification Management", "Push Notification पाठवणे आणि डिलिव्हरी अहवाल", """
        <h3>Push Notifications (<code>/notifications</code>)</h3>
        <p>येथे Title, Body, Category (<code>advisories</code>, <code>scan_updates</code>, <code>weather_alerts</code>, <code>announcements</code>), Language, Target Audience (All / Language / District / Crop) आणि Deep Link निवडून नोटिफिकेशन पाठवता येते. खालील तक्त्यात <code>delivered_count</code> आणि <code>failed_count</code> प्रत्यक्ष स्थितीनुसार दिसतात.</p>
        """),

        ("प्रकरण १६", "Settings and Platform Control Center", "संपूर्ण प्लॅटफॉर्म नियंत्रणे, APK Upload, सुरक्षा आणि Runtime Enforcement", """
        <h3>Settings Control Center (<code>/settings</code>)</h3>
        <p>नवीन <strong>Platform Settings Control Center</strong> मध्ये वरच्या बाजूला <strong>Search</strong>, <strong>Store Badge</strong> (<code>Supabase DB</code> / <code>Local Persistence</code>), <strong>Discard</strong>, <strong>Reset Category</strong> आणि <strong>Save Changes</strong> नियंत्रणे आहेत. डाव्या मेनूमध्ये खालील विभाग आहेत:</p>
        <table>
          <tr><th>विभाग</th><th>मुख्य नियंत्रणे व प्रत्यक्ष परिणाम</th></tr>
          <tr><td>General &amp; Platform</td><td>प्लॅटफॉर्म नाव, सपोर्ट ईमेल, डीफॉल्ट भाषा, नोंदणी चालू/बंद, Maintenance Mode.</td></tr>
          <tr><td>Website</td><td>SEO शीर्षक/वर्णन, ज्ञान संग्रह/घोषणा/APK डाउनलोड दृश्यमानता, सोशल दुवे.</td></tr>
          <tr><td>Android App &amp; APK</td><td>किमान आवृत्ती, Force Update, feature flags आणि <strong>नवीन APK थेट Upload करून वेबसाइटवर प्रकाशित करणे</strong>.</td></tr>
          <tr><td>Farmers &amp; Limits</td><td>नोंदणी परवानगी (<code>403</code>), <strong>Max Farms per Farmer</strong> (<code>POST /farms</code> वर लागू), दैनंदिन स्कॅन मर्यादा.</td></tr>
          <tr><td>Auth &amp; Security</td><td>Session timeout, login rate limit, किमान पासवर्ड लांबी, login failure निरीक्षण.</td></tr>
          <tr><td>Notifications &amp; AI</td><td>FCM स्थिती, <strong>AI Scanning Enabled</strong> (<code>503</code>), Confidence Threshold, प्रतिमा मर्यादा.</td></tr>
          <tr><td>Content, Localization &amp; Email</td><td>भाषा नियंत्रण, प्रकाशन नियम, SMTP स्थिती व <strong>Send Test Email</strong> चाचणी.</td></tr>
          <tr><td>Analytics, Integrations &amp; DB</td><td>आलेख डीफॉल्ट, Open-Meteo/FCM/Gemini toggles, live DB/Storage संख्या.</td></tr>
          <tr><td>Maintenance, History &amp; Backup</td><td>Confirmation सह Maintenance Mode, Settings History तपासणी आणि JSON Snapshot Export.</td></tr>
        </table>
        <div class="page-break"></div>
        <h3>नवीन Android APK Upload करून वेबसाइटवर कसे प्रकाशित करावे?</h3>
        <ol>
          <li><span class="step-badge">१</span><strong>Settings → Android App &amp; APK</strong> उघडा.</li>
          <li><span class="step-badge">२</span><strong>Signed APK File (.apk)</strong> निवडा (फक्त वैध स्वाक्षरी केलेले <code>.apk</code> स्वीकारावे).</li>
          <li><span class="step-badge">३</span><strong>Version Name</strong> (उदा. <code>0.9.1</code>) आणि <strong>Version Code</strong> (उदा. <code>2</code>) भरा.</li>
          <li><span class="step-badge">४</span><strong>Upload &amp; Publish APK</strong> दाबा — वेबसाइटवरील Download बटण लगेच नवीन APK देऊ लागेल.</li>
        </ol>
        """),

        ("प्रकरण १७", "Audit Logs", "Admin कृती आणि Settings बदलांची नोंद तपासणे", """
        <h3>Activity Logs (<code>/audit-logs</code>) आणि Settings History</h3>
        <p>Admin ने केलेले प्रत्येक महत्त्वाचे बदल (शेतकरी/स्कॅन अपडेट, रोग/सल्ला हटवणे, CSV Export, Settings अपडेट/रीसेट) तारीख, Admin ID व तपशीलासह नोंदवले जातात. Settings → Audit &amp; Settings History मध्ये मागील आणि नवीन मूल्य (<code>previous_value → new_value</code>) फिल्टर करून पाहता येते.</p>
        <div class="page-break"></div>
        <h3>Audit Log तपासण्याचे महत्त्व</h3>
        <p>कोणता बदल कोणी आणि केव्हा केला याचा अचूक पुरावा राहतो. कोणतेही पासवर्ड, टोकन किंवा API Key कधीही Audit Log मध्ये नोंदवले जात नाहीत.</p>
        """),

        ("प्रकरण १८", "System Health and Maintenance", "आरोग्य तपासणी आणि सुरक्षित Maintenance Mode", """
        <h3>Maintenance Mode वापरताना काळजी</h3>
        <p>Settings → Maintenance मध्ये <strong>Maintenance Mode</strong> किंवा <strong>API Maintenance Mode</strong> चालू करण्यापूर्वी Confirmation Dialog येतो. हे चालू केल्यावर सामान्य शेतकरी Write विनंत्या (POST/PUT/DELETE) <code>HTTP 503</code> संदेशासह थांबतात, परंतु Super Admin ला <code>/api/v1/admin/*</code> द्वारे संपूर्ण प्रवेश सुरू राहतो.</p>
        <div class="page-break"></div>
        <h3>Database व Storage आरोग्य तपासणी</h3>
        <p>Settings → Database &amp; Storage मध्ये PostgreSQL कनेक्टिव्हिटी, एकूण शेतकरी, शेते, पिके, स्कॅन्स आणि Storage Bucket नाव थेट तपासता येते.</p>
        """),

        ("प्रकरण १९", "Security Best Practices", "Super Admin साठी अनिवार्य सुरक्षा नियम", """
        <ul>
          <li>Admin पासवर्ड मजबूत ठेवा व कधीही कोणाशी शेअर करू नका.</li>
          <li><code>SUPABASE_SERVICE_ROLE_KEY</code>, <code>GEMINI_API_KEY</code>, <code>SMTP_PASSWORD</code> किंवा Firebase JSON केवळ सर्व्हर Environment Variables मध्ये ठेवा.</li>
          <li>सार्वजनिक किंवा सामायिक संगणकावर Admin Panel वापरल्यास काम झाल्यावर Logout करा.</li>
          <li>Audit Logs आणि Settings History आठवड्यातून किमान एकदा तपासा.</li>
        </ul>
        <div class="page-break"></div>
        <h3>शेतकरी डेटा गोपनीयता तत्त्वे</h3>
        <p>Least-Privilege तत्त्व पाळा; शेतकऱ्यांचे वैयक्तिक संपर्क तपशील अनावश्यक Export करू नका आणि Admin खात्यावर संशयास्पद प्रवेश आढळल्यास त्वरित पासवर्ड बदला.</p>
        """),

        ("प्रकरण २०", "Troubleshooting (अडचणी व उपाय)", "सामान्य Admin व प्लॅटफॉर्म त्रुटींचे निवारण", """
        <table>
          <tr><th>समस्या</th><th>तपासणी व उपाय</th></tr>
          <tr><td>Admin Login होत नाही</td><td>संबंधित ईमेलला Supabase <code>profiles</code> मध्ये <code>role = 'super_admin'</code> आणि <code>is_active = true</code> आहे का ते तपासा.</td></tr>
          <tr><td>Website वर APK "Coming Soon" दाखवते</td><td>Settings → Android App &amp; APK मध्ये जाऊन वैध <code>.apk</code> अपलोड करा किंवा सर्व्हरवरील <code>public/downloads</code> तपासा.</td></tr>
          <tr><td>Announcement Android मध्ये दिसत नाही</td><td>Status <code>published</code> आहे का, भाषा (mr/hi/en) जुळते का आणि Start/End तारीख वैध आहे का ते तपासा.</td></tr>
          <tr><td>AI Service Unavailable (503)</td><td>Settings → AI मध्ये AI Scanning चालू आहे का आणि <code>GEMINI_API_KEY</code> वैध आहे का ते तपासा.</td></tr>
          <tr><td>Settings Save होत नाहीत</td><td>Admin सत्र वैध आहे का तपासा; तसेच XSS/HTML किंवा मर्यादेबाहेरील चुकीची संख्या तर टाकली नाही ना ते पहा.</td></tr>
        </table>
        """),

        ("प्रकरण २१", "Daily, Weekly आणि Monthly Admin Checklist", "नियमित प्लॅटफॉर्म व्यवस्थापनाची कार्यसूची", """
        <div class="card">
          <strong>दररोज (Daily):</strong>
          <ul>
            <li>Dashboard KPIs आणि 24h स्कॅन आकडेवारी तपासणे.</li>
            <li>Pending Scan Reviews आणि नवीन Contact Messages पाहणे.</li>
            <li>AI Diagnostics व वेबसाइट Health (<code>/api/v1/health</code>) तपासणे.</li>
          </ul>
        </div>
        <div class="card">
          <strong>साप्ताहिक (Weekly):</strong>
          <ul>
            <li>Low-Confidence स्कॅन दर व Analytics मधील ट्रेंड्स पाहणे.</li>
            <li>जुने कृषी सल्ले आणि रोग माहिती अद्ययावत करणे.</li>
            <li>Push Notification मधील Failed नोंदी तपासणे.</li>
          </ul>
        </div>
        <div class="card">
          <strong>मासिक (Monthly):</strong>
          <ul>
            <li>Audit Logs आणि Settings History चे पूर्ण पुनरावलोकन करणे.</li>
            <li>Settings JSON Snapshot Export करणे व Supabase Backup स्थिती तपासणे.</li>
            <li>Android APK आवृत्ती व स्टोरेज वापर तपासणे.</li>
          </ul>
        </div>
        <div class="page-break"></div>
        <h3>त्वरित संदर्भ (Admin Quick Reference)</h3>
        <table>
          <tr><th>कार्य</th><th>नेव्हिगेशन मार्ग</th></tr>
          <tr><td>नवीन APK प्रकाशित करणे</td><td>Settings → Android App &amp; APK → Upload &amp; Publish APK</td></tr>
          <tr><td>घोषणा प्रकाशित करणे</td><td>Announcements → + New Announcement → Publish</td></tr>
          <tr><td>स्कॅन पुनरावलोकन</td><td>Scan Reports → स्कॅन निवडा → Review Status अपडेट करा</td></tr>
          <tr><td>Maintenance Mode</td><td>Settings → Maintenance → Save Changes (Confirm करा)</td></tr>
        </table>
        """),
    ]

    toc_html = "".join(
        f'<div class="toc-item"><span><strong>{num}:</strong> {title}</span><span>{sub[:45]}…</span></div>'
        for num, title, sub, _ in chapters
    )

    chapters_html = ""
    for num, title, sub, body in chapters:
        chapters_html += f"""
        <section class="chapter">
          <div class="chapter-banner">
            <div class="chapter-num">{num}</div>
            <h2>{title}</h2>
            <p>{sub}</p>
          </div>
          {body}
        </section>
        """

    return f"""<!DOCTYPE html>
<html lang="mr">
<head>
  <meta charset="UTF-8" />
  <title>CropDoctor AI — सुपर अ‍ॅडमिन वापरकर्ता मार्गदर्शिका</title>
  <style>{COMMON_CSS}</style>
</head>
<body>
  <div class="cover">
    <div>
      <img src="{uri('docs/branding/dark/cropdoctor-logo-dark-512w.png')}" style="height:56px;" alt="CropDoctor AI Logo" />
      <div style="margin-top:26px;">
        <span class="cover-badge">अधिकृत Super Admin प्रशिक्षण पुस्तिका</span>
        <h1>CropDoctor AI<br/>सुपर अ‍ॅडमिन वापरकर्ता मार्गदर्शिका</h1>
        <p class="cover-sub">CropDoctor AI प्लॅटफॉर्म संचालन, Analytics, शेतकरी व पीक व्यवस्थापन, AI स्कॅन पुनरावलोकन, घोषणा, Push Notifications, APK प्रकाशन आणि Settings Control Center साठी संपूर्ण मराठी हस्तपुस्तिका.</p>
      </div>
    </div>

    <div class="cover-hero">
      <div>
        <div style="font-size:11pt; font-weight:700; color:#bef264; margin-bottom:6px;">हस्तपुस्तिकेतील प्रमुख विभाग:</div>
        <ul style="margin:0; padding-left:18px; font-size:9.8pt; color:#ecfdf5;">
          <li>Admin सुरक्षा, Dashboard व Analytics</li>
          <li>Farmers, Farms, Plots व Crops निरीक्षण</li>
          <li>AI Scan Review व AI Provider Monitoring</li>
          <li>Diseases, Advisories, Blogs व Announcements</li>
          <li>Settings Control Center व Audit Logs</li>
          <li>Troubleshooting व Daily/Weekly/Monthly Checklists</li>
        </ul>
      </div>
      <img src="{uri('apps/web/public/images/advisory-landscape-3d.webp')}" alt="CropDoctor AI Admin" />
    </div>

    <div class="cover-meta">
      <span>Admin URL: https://farmer.refixer.in/login</span>
      <span>भाषा: मराठी (Devanagari)</span>
      <span>आवृत्ती: 2026.12</span>
    </div>
  </div>

  <section class="chapter">
    <div class="chapter-banner">
      <div class="chapter-num">अनुक्रमणिका (Table of Contents)</div>
      <h2>सुपर अ‍ॅडमिन मार्गदर्शिका — २१ प्रकरणे</h2>
      <p>प्रत्येक मॉड्यूलचे अचूक, सुरक्षित व व्यावहारिक मार्गदर्शन</p>
    </div>
    {toc_html}
  </section>

  {chapters_html}
</body>
</html>
"""


def render_pdf(html_path: Path, pdf_path: Path) -> None:
    subprocess.run(
        [
            CHROME,
            "--headless=new",
            "--disable-gpu",
            "--no-pdf-header-footer",
            f"--print-to-pdf={pdf_path}",
            html_path.as_uri(),
        ],
        check=True,
    )


def main() -> None:
    farmer_html = SRC_DIR / "farmer-manual-mr.html"
    admin_html = SRC_DIR / "admin-manual-mr.html"
    farmer_pdf = MANUALS_DIR / "CropDoctor_AI_Farmer_User_Manual_Marathi.pdf"
    admin_pdf = MANUALS_DIR / "CropDoctor_AI_Super_Admin_User_Manual_Marathi.pdf"

    farmer_html.write_text(build_farmer_manual_html(), encoding="utf-8")
    admin_html.write_text(build_admin_manual_html(), encoding="utf-8")

    render_pdf(farmer_html, farmer_pdf)
    render_pdf(admin_html, admin_pdf)

    print("Generated:", farmer_pdf, farmer_pdf.stat().st_size)
    print("Generated:", admin_pdf, admin_pdf.stat().st_size)


if __name__ == "__main__":
    main()
