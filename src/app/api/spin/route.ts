import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

/**
 * GET /api/spin
 * Public zero-account endpoint: returns shop name + active wheel + owner's active offers.
 * Stores NO customer account and NO personal data.
 */
export async function GET() {
  try {
    const db = await getDb();
    const [settings, activeWheel] = await Promise.all([
      db.getShopSettings(),
      db.getActiveWheel(),
    ]);

    if (!activeWheel) {
      return NextResponse.json({ success: false, error: 'No active wheel configured' }, { status: 404 });
    }

    const segments = await db.getWheelRewards(activeWheel.id, true);

    return NextResponse.json({
      success: true,
      data: {
        shopName: settings.shop_name,
        wheel: activeWheel,
        segments,
      },
    });
  } catch (err) {
    console.error('Error in GET /api/spin:', err);
    return NextResponse.json({ success: false, error: 'Failed to load wheel' }, { status: 500 });
  }
}

/**
 * POST /api/spin
 * Public zero-account spin: selects a weighted random active offer from the owner's wheel.
 * Stores NO customer record or CV/personal data.
 */
export async function POST() {
  try {
    const db = await getDb();
    const activeWheel = await db.getActiveWheel();

    if (!activeWheel) {
      return NextResponse.json({ success: false, error: 'No active wheel configured' }, { status: 404 });
    }

    const allSegments = await db.getWheelRewards(activeWheel.id, true);
    const eligibleSegments = allSegments.filter(
      (s) => s.is_active && s.weight > 0 && (s.stock === -1 || s.stock > 0)
    );

    if (eligibleSegments.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No active offers available on the wheel right now.' },
        { status: 400 }
      );
    }

    const totalWeight = eligibleSegments.reduce((acc, s) => acc + s.weight, 0);
    const randInt = crypto.randomInt(0, totalWeight);

    let cumulative = 0;
    let selected = eligibleSegments[0];
    for (const seg of eligibleSegments) {
      cumulative += seg.weight;
      if (randInt < cumulative) {
        selected = seg;
        break;
      }
    }

    if (selected.stock > 0) {
      await db.decrementRewardStock(selected.id);
    }

    const segmentIndex = allSegments.findIndex((s) => s.id === selected.id);

    return NextResponse.json({
      success: true,
      data: {
        reward: selected,
        segmentIndex: segmentIndex >= 0 ? segmentIndex : 0,
      },
    });
  } catch (err) {
    console.error('Error in POST /api/spin:', err);
    return NextResponse.json({ success: false, error: 'Failed to spin wheel' }, { status: 500 });
  }
}
