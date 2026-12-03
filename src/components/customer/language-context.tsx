'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export type Language = 'en' | 'hi';

interface Dictionary {
  [key: string]: {
    en: string;
    hi: string;
  };
}

export const translations: Dictionary = {
  // Navigation
  nav_home: { en: 'Home', hi: 'होम' },
  nav_spin: { en: 'Lucky Spin', hi: 'लकी स्पिन' },
  nav_rewards: { en: 'Vouchers', hi: 'कूपन्स' },
  nav_points: { en: 'Points', hi: 'पॉइंट्स' },
  nav_qr: { en: 'Store Pass', hi: 'मेरा QR' },
  nav_history: { en: 'Receipts', hi: 'खरीद बिल' },
  nav_progress: { en: 'Milestones', hi: 'मंथली टारगेट' },

  // Welcome & Home
  welcome_title: { en: 'Welcome back,', hi: 'नमस्ते!' },
  welcome_subtitle: {
    en: 'Earn reward points, spin for discounts, and unlock milestone perks every time you shop.',
    hi: 'दुकान पर हर खरीद पर पाएं पॉइंट्स और डिस्काउंट!',
  },
  points_balance: { en: 'Reward Points', hi: 'कुल पॉइंट्स' },
  spins_available: { en: 'Lucky Spins Ready', hi: 'स्पिन्स बाकी' },
  spin_wheel_cta: { en: 'Spin the Rewards Wheel', hi: 'व्हील घुमाएं & इनाम जीतें!' },
  spin_wheel_subcta: { en: 'Instant discounts & points await you', hi: 'तुरंत इनाम जीतें' },
  monthly_progress_title: { en: 'Monthly Spending Goal', hi: 'इस महीने की शॉपिंग' },
  more_to_unlock: { en: 'more to unlock next reward', hi: 'अगले इनाम के लिए और शॉपिंग करें' },
  active_coupons_title: { en: 'Active Coupons & Perks', hi: 'आपके एक्टिव कूपन्स' },
  view_all_coupons: { en: 'View All Vouchers', hi: 'सभी कूपन्स देखें' },
  recent_activity: { en: 'Recent Store Visits', hi: 'हाल की खरीदारी' },
  no_purchases_yet: {
    en: 'No store purchases recorded yet. Present your Store Pass at the checkout counter!',
    hi: 'अभी कोई बिल नहीं है। अगली बार काउंटर पर QR दिखाएं!',
  },
  show_qr_at_counter: { en: 'Scan Store Pass at Billing Counter', hi: 'काउंटर पर अपना QR कोड दिखाएं' },
  store_value: { en: 'Store Credit Value', hi: 'स्टोर डिस्काउंट वैल्यू' },

  // Spin Wheel
  spin_title: { en: 'Lucky Rewards Wheel', hi: 'धमाका लकी स्पिन' },
  spin_subtitle: {
    en: 'Spin to win store discounts, bonus loyalty points, and exclusive gifts on every visit.',
    hi: 'पहिया घुमाएं और तुरंत डिस्काउंट या पॉइंट्स जीतें!',
  },
  spin_now_btn: { en: 'SPIN NOW', hi: 'SPIN NOW' },
  spinning: { en: 'Spinning...', hi: 'पहिया घूम रहा है...' },
  no_spins_left: {
    en: 'No spins left today! Spend ₹500 or more in-store to unlock additional lucky spins.',
    hi: 'स्पिन समाप्त हो गए हैं! ₹500 की खरीद पर 1 नया स्पिन मिलेगा।',
  },
  win_dialog_title: { en: 'Congratulations! 🎉', hi: 'बधाई हो! 🎉' },
  claim_reward_btn: { en: 'Claim Reward to Wallet', hi: 'इनाम कलेक्ट करें' },

  // Rewards Wallet
  rewards_title: { en: 'Vouchers & Reward Wallet', hi: 'इनाम और कूपन वॉलेट' },
  tab_active: { en: 'Available', hi: 'एक्टिव' },
  tab_used: { en: 'Redeemed', hi: 'उपयोग किए' },
  tab_expired: { en: 'Expired', hi: 'एक्सपायर' },
  min_spend_req: { en: 'Min Purchase', hi: 'न्यूनतम बिल' },
  expires_on: { en: 'Valid Until', hi: 'वैधता' },
  code_copied: { en: 'Voucher code copied to clipboard!', hi: 'कोड कॉपी हो गया!' },
  no_coupons_msg: {
    en: 'You have no active vouchers right now. Spin the wheel to unlock fresh store deals!',
    hi: 'कोई कूपन नहीं है। स्पिन व्हील घुमाकर इनाम जीतें!',
  },

  // Points Ledger
  points_title: { en: 'Loyalty Points Balance', hi: 'लॉयल्टी पॉइंट्स लेजर' },
  points_subtitle: {
    en: '100 Points = ₹1.00 direct checkout discount',
    hi: '100 पॉइंट्स = ₹1 छूट काउंटर पर',
  },
  points_earned_label: { en: 'Total Earned', hi: 'कमाए गए' },
  points_redeemed_label: { en: 'Total Redeemed', hi: 'उपयोग किए' },

  // QR Page
  my_qr_title: { en: 'Digital Member Store Pass', hi: 'आपका काउंटर QR कोड' },
  my_qr_instruction: {
    en: 'Show this QR code to the store owner during checkout to automatically earn points and redeem vouchers.',
    hi: 'बिलिंग के समय स्टोर ओनर को यह QR कोड स्कैन कराएं',
  },
  customer_id_label: { en: 'Membership ID', hi: 'कस्टमर कोड' },
  optional_profile_link: { en: 'Add Name or Mobile (Optional)', hi: 'नाम या फोन नंबर जोड़ें (ऐच्छिक)' },
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType>({
  language: 'en',
  setLanguage: () => {},
  t: (key: string) => key,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>('en');

  useEffect(() => {
    const saved = localStorage.getItem('shopreward_lang') as Language;
    if (saved === 'hi' || saved === 'en') {
      setLanguageState(saved);
    } else {
      setLanguageState('en');
    }
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('shopreward_lang', lang);
  };

  const t = (key: string): string => {
    const entry = translations[key];
    if (!entry) return key;
    return entry[language] || entry.en || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
