import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const text = searchParams.get('text');
    const type = searchParams.get('type') || 'text';
    const code = searchParams.get('code');
    const format = searchParams.get('format') || 'dataurl'; // 'dataurl' or 'png'

    let targetUrl = text;

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      `${req.headers.get('x-forwarded-proto') || 'http'}://${req.headers.get('host')}`;

    if (type === 'shop') {
      targetUrl = `${appUrl}/`;
    } else if (type === 'customer' && code) {
      targetUrl = `${appUrl}/qr?code=${encodeURIComponent(code)}`;
    }

    if (!targetUrl) {
      return NextResponse.json({ success: false, error: 'Target URL is required' }, { status: 400 });
    }

    if (format === 'png') {
      const pngBuffer = await QRCode.toBuffer(targetUrl, {
        width: 400,
        margin: 2,
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      });

      return new NextResponse(pngBuffer as unknown as BodyInit, {
        headers: {
          'Content-Type': 'image/png',
          'Cache-Control': 'public, max-age=86400',
        },
      });
    }

    // Default: Data URL
    const dataUrl = await QRCode.toDataURL(targetUrl, {
      width: 320,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    });

    return NextResponse.json({
      success: true,
      dataUrl,
      targetUrl,
    });
  } catch (err: unknown) {
    console.error('Error in /api/qr:', err);
    return NextResponse.json({ success: false, error: 'Failed to generate QR' }, { status: 500 });
  }
}
