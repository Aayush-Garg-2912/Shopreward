import React from 'react';
import { verifyExpressCounterKey } from '@/lib/auth/admin';
import { getDb } from '@/lib/db';
import { ExpressCounterClient } from '@/components/express/express-counter-client';
import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function ExpressCounterPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  const owner = await verifyExpressCounterKey(key);

  if (!owner) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
        <div className="max-w-sm w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-red-400 mx-auto" />
          <h1 className="text-lg font-black">Express Counter Link Invalid</h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            This shortcut link has expired (or the Owner changed their password). Open Admin to get your updated Express Counter link.
          </p>
          <Link
            href="/admin/login"
            className="inline-block mt-2 px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-black text-xs"
          >
            Go to Owner Login
          </Link>
        </div>
      </div>
    );
  }

  const db = await getDb();
  const [settings, activeWheel] = await Promise.all([
    db.getShopSettings(),
    db.getActiveWheel(),
  ]);
  const rewards = activeWheel ? await db.getWheelRewards(activeWheel.id, true) : [];

  return (
    <ExpressCounterClient
      expressKey={key}
      shopName={settings.shop_name}
      initialRewards={rewards}
    />
  );
}
