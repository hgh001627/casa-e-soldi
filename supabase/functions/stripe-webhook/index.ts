import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import Stripe from 'https://esm.sh/stripe@14.21.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.7';

serve(async (req) => {
  const stripeKey = Deno.env.get('STRIPE_SECRET_KEY')!;
  const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET')!;
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  const stripe = new Stripe(stripeKey, { apiVersion: '2023-10-16' });
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const signature = req.headers.get('stripe-signature');
  const body = await req.text();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature!, webhookSecret);
  } catch (err: any) {
    return new Response(`Webhook Error: ${err.message}`, { status: 400 });
  }

  try {
    if (
      event.type === 'checkout.session.completed' ||
      event.type === 'customer.subscription.created' ||
      event.type === 'customer.subscription.updated' ||
      event.type === 'customer.subscription.deleted'
    ) {
      let customerId: string | null = null;
      let subscriptionId: string | null = null;
      let familyId: string | null = null;
      let status = 'active';
      let periodEnd: string | null = null;

      if (event.type === 'checkout.session.completed') {
        const session = event.data.object as Stripe.Checkout.Session;
        customerId = session.customer as string;
        subscriptionId = session.subscription as string;
        familyId = session.metadata?.family_id || null;
      } else {
        const sub = event.data.object as Stripe.Subscription;
        customerId = sub.customer as string;
        subscriptionId = sub.id;
        familyId = sub.metadata?.family_id || null;
        status = sub.status;
        if (sub.current_period_end) {
          periodEnd = new Date(sub.current_period_end * 1000).toISOString();
        }
      }

      const isProActive = status === 'active' || status === 'trialing';
      const targetPlan = event.type === 'customer.subscription.deleted' || !isProActive ? 'free' : 'pro';

      if (familyId) {
        await supabase.from('subscriptions').upsert(
          {
            family_id: familyId,
            plan: targetPlan,
            status,
            stripe_customer_id: customerId,
            stripe_subscription_id: subscriptionId,
            current_period_end: periodEnd,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'family_id' }
        );
      } else if (customerId) {
        await supabase
          .from('subscriptions')
          .update({
            plan: targetPlan,
            status,
            stripe_subscription_id: subscriptionId,
            current_period_end: periodEnd,
            updated_at: new Date().toISOString(),
          })
          .eq('stripe_customer_id', customerId);
      }
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (err: any) {
    return new Response(`Handler Error: ${err.message}`, { status: 500 });
  }
});