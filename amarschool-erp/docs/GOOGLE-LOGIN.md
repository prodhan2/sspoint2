# Google দিয়ে সাইন ইন — চালু করার গাইড

কোড полностью তৈরি। শেষ ধাপে শুধু **Google Cloud** থেকে একটা OAuth Client বানিয়ে
**Supabase Dashboard**-এ বসাতে হবে (client secret কানেক্টরের ভেতর দিয়ে সেট করা যায় না,
তাই এই একটাই কাজ ড্যাশবোর্ডে করতে হবে)।

---

## ১. Google Cloud Console-এ OAuth Client

1. https://console.cloud.google.com/ → উপরে **project selector** → **New Project** →
   নাম দিন `SSPoint ERP` → Create.
2. বাম মেনু → **APIs & Services → OAuth consent screen**
   - User type: **External** → Create
   - App name: `SSPoint ERP`, support email: আপনার ইমেইল
   - Audience/Test users: **Add users** → যাদের Google দিয়ে ঢুকতে দিতে চান তাদের Gmail
     (অ্যাপ "Testing" অবস্থায় থাকলে শুধু এই ইউজাররাই ঢুকতে পারবে — এটাই নিরাপদ)
   - Save
3. **APIs & Services → Credentials → Create Credentials → OAuth client ID**
   - Application type: **Web application**
   - Name: `SSPoint Web`
   - **Authorized JavaScript origins** → Add:
     ```
     https://sspoint-edu.vercel.app
     ```
   - **Authorized redirect URIs** → Add (এটা হুবহু দিতে হবে):
     ```
     https://iaxgggfdxtlwirafuyqc.supabase.co/auth/v1/callback
     ```
   - Create → **Client ID** আর **Client secret** কপি করুন

## ২. Supabase-এ প্রোভাইডার চালু

https://supabase.com/dashboard/project/iaxgggfdxtlwirafuyqc/auth/providers

1. **Google** → Enable
2. Client ID + Client secret পেস্ট করুন (উপরের ধাপ থেকে)
3. Save

> ইতিমধ্যে সেট করা আছে: Site URL `https://sspoint-edu.vercel.app` এবং
> redirect allow-list (`/login`, `/auth/callback`, localhost)। আর কিছু বদলাতে হবে না।

## ৩. ব্যবহার

1. https://sspoint-edu.vercel.app/login
2. **Google দিয়ে সাইন ইন** বাটন
3. Google অ্যাকাউন্ট বেছে নিন → সোজা ড্যাশবোর্ডে

## রোল কীভাবে ঠিক হয়

`app_users` টেবিলে ওই Google ইমেইলের row থাকলে তার `role`, `name`, `mobile` ব্যবহার হয়।
না থাকলে অ্যাকাউন্ট **student** রোলে ঢোকে (`status: Guest`, `roleSource: new-google-account`)।

ইমেইল আগে থেকে বসিয়ে দিতে চাইলে:

```sql
insert into app_users (id, name, email, role, status)
values ('USR-9', 'Nusrat Jahan', 'nusrat@gmail.com', 'admin', 'Active');
```

## টেস্টিং থেকে Production-এ

OAuth consent screen **Testing**-এ থাকলে ১০০ জন পর্যন্ত টেস্ট ইউজার চলে (token ৭ দিনে
expire হয়)। সবার জন্য খুলতে চাইলে **Publish app** চাপুন — Google-এর verification লাগতে
পারে, তবে `email`/`profile` scope-এ সাধারণত সহজে পাস হয়।

## ফাইল কোথায় কী

| ফাইল | কাজ |
|---|---|
| `src/lib/supabase.js` | `signInWithGoogle()`, `completeOAuth()`, `resolveGoogleUser()`, `signOutSupabase()` |
| `src/pages/Login.jsx` | Google বাটন + `/login?code=…` ফিরে আসার হ্যান্ডলার |
| `src/context/AppContext.jsx` | `loginWithGoogle(profile)` — সেশন সেভ |
| `src/pages/AuthCallback.jsx` | আলাদা callback রুট (ভবিষ্যতে `/auth/callback` ডিপ্লয় করলে) |
