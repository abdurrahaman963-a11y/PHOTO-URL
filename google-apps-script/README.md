# 📸 Student Photo Management System - Setup & Deployment Guide

Mobile-First Direct Camera → Google Drive (Class-wise) → Short Token URL → Google Sheets System.

---

## 🇧🇩 বাংলা নির্দেশিকা (Step-by-step Setup)

### ধাপ ১: Google Spreadsheet তৈরি করুন
1. [Google Sheets](https://sheets.new) এ যান এবং একটি নতুন Spreadsheet তৈরি করুন।
2. ফাইলের নাম দিন: `Student Photo Database`

### ধাপ ২: Google Apps Script কোড পেস্ট করুন
1. Spreadsheet-এর মেনু থেকে **Extensions** > **Apps Script**-এ ক্লিক করুন।
2. ডিফল্ট কোড মুছে ফেলে `google-apps-script/Code.gs` ফাইলের সম্পূর্ণ কোডটি পেস্ট করুন।
3. প্রজেক্টের নাম দিন `Student-Photo-API` এবং **Save (Ctrl+S)** করুন।

### ধাপ ৩: প্রাথমিক ডেটাবেস সেটআপ চালান (Run Initial Setup)
1. Apps Script এডিটর থেকে dropdown-এ `setupInitialSystem` ফাংশন সিলেক্ট করুন।
2. **Run** বাটনে ক্লিক করুন।
3. প্রথমবার Google আপনার Drive এবং Sheets অ্যাক্সেসের অনুমতি চাইবে (Review Permissions > Choose Account > Advanced > Go to Student-Photo-API (unsafe) > Allow)।
4. এটি স্বয়ংক্রিয়ভাবে তৈরি করবে:
   - ১০টি Class Tab (`CLASS_01` থেকে `CLASS_10`)
   - `APP_CONFIG` (PIN Hash ও Drive ফোল্ডার ম্যাপিং)
   - `AUDIT_LOG` (সকল আপলোড ও পরিবর্তন ট্র্যাকিং)
   - `TOKEN_REGISTRY` (Short Token এবং Drive Image ম্যাপিং)
   - Google Drive-এ `Student_Photos_Archive` এবং তার ভেতর প্রতিটি ক্লাসের জন্য আলাদা সাব-ফোল্ডার!

### ধাপ ৪: Web App হিসেবে Deploy করুন
1. Apps Script এডিটরের উপরে ডানপাশে **Deploy** > **New deployment** এ ক্লিক করুন।
2. বামপাশের গিয়ার আইকনে ক্লিক করে **Web app** সিলেক্ট করুন।
3. কনফিগারেশন:
   - **Description**: `Student Photo Web App API v1`
   - **Execute as**: `Me (your email)`
   - **Who has access**: `Anyone` *(গুরুত্বপূর্ণ: মোবাইল অ্যাপ যাতে সরাসরি ছবি আপলোড করতে পারে)*
4. **Deploy** বাটনে ক্লিক করুন এবং প্রাপ্ত **Web app URL** কপি করে নিন।
   *(উদাহরণ: `https://script.google.com/macros/s/AKfycb.../exec`)*

### ধাপ ৫: Frontend Web App-এ কানেক্ট করুন
1. এই Web Application-টি ওপেন করুন।
2. উপরের ডানদিকের **⚙️ Settings** বা **Admin Panel**-এ যান।
3. **Google Apps Script Web App URL** বক্সে আপনার কপি করা URL পেস্ট করুন এবং **Live Mode** চালু করুন।
4. **Test Connection** চাপুন - সংযোগ সফল হলে সবুজ চিহ্ন দেখাবে!

---

## 🔑 ডিফল্ট লগইন তথ্য (Default Access PINs)

| Class | Tab ID | Default PIN |
|---|---|---|
| Class 01 | CLASS_01 | `1111` |
| Class 02 | CLASS_02 | `2222` |
| Class 03 | CLASS_03 | `3333` |
| Class 04 | CLASS_04 | `4444` |
| Class 05 | CLASS_05 | `5555` |
| Class 06 | CLASS_06 | `6666` |
| Class 07 | CLASS_07 | `7777` |
| Class 08 | CLASS_08 | `8888` |
| Class 09 | CLASS_09 | `9999` |
| Class 10 | CLASS_10 | `1010` |
| **Master Admin** | **ADMIN** | **`999999`** |

> 🔒 **নিরাপত্তা নোট**: Admin Panel থেকে যে কোনো ক্লাসের PIN বা Master Admin PIN পরিবর্তন করতে পারবেন। প্রতিটি PIN ব্রাউজার বা শিটে প্লেইনটেক্সট থাকে না, বরং **SHA-256 Hash** হিসেবে সংরক্ষিত থাকে।

---

## 🚀 Frontend Deployment to Vercel / GitHub Pages

### Option A: Vercel (Recommended)
1. এই প্রজেক্টটি GitHub-এ পুশ করুন।
2. [Vercel](https://vercel.com) এ লগইন করে **New Project** > Import Repository সিলেক্ট করুন।
3. Framework Preset: **Vite**
4. **Deploy** চাপুন।

### Option B: Static Single-Page HTML/JS Export
- এই অ্যাপের ভেতর **Settings > Export Project** থেকে সম্পূর্ণ সোর্স কোড ডাউনলোড করে যে কোনো হোস্টিংয়ে আপলোড করতে পারেন।
