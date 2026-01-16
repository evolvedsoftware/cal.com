import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import type Stripe from 'stripe';

import stripe from '@calcom/features/ee/payments/server/stripe';
import { IS_PRODUCTION } from '@calcom/lib/constants';
import { HttpError as HttpCode } from '@calcom/lib/http-error';
import { getServerErrorFromUnknown } from '@calcom/lib/server/getServerErrorFromUnknown';
import { prisma } from '@calcom/prisma';

// No special config needed for App Router; body parsing handled manually

// Helper to handle subscription update events
const handleSubscriptionUpdate = async (event: Stripe.Event) => {
  const subscription = event.data.object as Stripe.Subscription;
  if (!subscription.id) {
    throw new HttpCode({ statusCode: 400, message: 'Subscription ID not found' });
  }

  const app = await prisma.credential.findFirst({
    where: { subscriptionId: subscription.id },
  });

  if (!app) {
    throw new HttpCode({
      statusCode: 202,
      message: `No credential found with subscription ID ${subscription.id}`,
    });
  }

  await prisma.credential.update({
    where: { id: app.id },
    data: { paymentStatus: subscription.status },
  });
};

// Helper to handle subscription deletion events
const handleSubscriptionDeleted = async (event: Stripe.Event) => {
  const subscription = event.data.object as Stripe.Subscription;
  if (!subscription.id) {
    throw new HttpCode({ statusCode: 400, message: 'Subscription ID not found' });
  }

  const app = await prisma.credential.findFirst({
    where: { subscriptionId: subscription.id },
  });

  if (!app) {
    throw new HttpCode({
      statusCode: 202,
      message: `No credential found with subscription ID ${subscription.id}`,
    });
  }

  // Mark credential as inactive
  await prisma.credential.update({
    where: { id: app.id },
    data: { paymentStatus: 'inactive', billingCycleStart: null },
  });
};

const webhookHandlers: Record<string, (event: Stripe.Event) => Promise<void>> = {
  'customer.subscription.updated': handleSubscriptionUpdate,
  'customer.subscription.deleted': handleSubscriptionDeleted,
};

export async function POST(req: NextRequest, res?: any) { if (req.method !== 'POST') { if (res) { res.status(405).json({ message: 'Method Not Allowed' }); } else { return { status: 405, body: { message: 'Method Not Allowed' } }; } return; }
  try {
    const sig = req.headers.get ? req.headers.get('stripe-signature') : req.headers['stripe-signature'];
    if (!sig) {
      throw new HttpCode({ statusCode: 400, message: 'Missing stripe-signature' });
    }

    if (!process.env.STRIPE_WEBHOOK_SECRET_APPS) {
      throw new HttpCode({
        statusCode: 500,
        message: 'Missing process.env.STRIPE_WEBHOOK_SECRET_APPS',
      });
    }

    const payload = await req.text(); // raw body string
    const event = stripe.webhooks.constructEvent(
      payload,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET_APPS
    );

    const handler = webhookHandlers[event.type];
    if (handler) {
      await handler(event);
    } else {
      // Unhandled event type – respond with 202 as per original behavior
      throw new HttpCode({
        statusCode: 202,
        message: `Unhandled Stripe Webhook event type ${event.type}`,
      });
    }

    res?.status(200).json({ received: true });
    return;
  } catch (errRaw) {
    const err = getServerErrorFromUnknown(errRaw);
    if (!err.message.includes('No credential found with subscription ID')) {
      console.error(`Webhook Error: ${err.message}`);
    }
    const body: any = { message: err.message };
    if (!IS_PRODUCTION && err.cause?.stack) {
      body.stack = err.cause.stack;
    }
    if (res) {
    res.status(err.statusCode).json(body);
    return;
  }
  return { status: err.statusCode, body };

  }
}


export default async function handler(req: NextRequest, res?: any) {
  // Ensure method is POST as per original API behavior
  if (req.method !== 'POST') {
    res?.status(405).json({ message: 'Method Not Allowed' });
    return;
  }
  return POST(req, res);
}

export async function GET() {
  // Method Not Allowed for GET requests as per original behavior
  return new Response(JSON.stringify({ message: 'Method Not Allowed' }), {
    status: 405,
    headers: { 'Content-Type': 'application/json' },
  });
}

