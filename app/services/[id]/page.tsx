import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Clock3,
  IndianRupee,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import { allServices, servicesById, type Service } from '@/lib/services';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://quick-services-beta.vercel.app';
const SUPPORT_PHONE = '+919682645127';
const SUPPORT_PHONE_DISPLAY = '+91 96826 45127';

type Params = { id: string };

export function generateStaticParams(): Params[] {
  return allServices.map((service) => ({ id: service.id }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { id } = await params;
  const service = servicesById[id];
  if (!service) return { title: 'Service Not Found' };

  const title = `${service.name} in Srinagar & Kashmir`;
  const description = `Book ${service.name.toLowerCase()} at home across Srinagar, Handwara, Kupwara & Kashmir. Upfront pricing from ₹${service.numericPrice}, background-checked specialists, OTP-verified booking. ${service.description}`;

  return {
    title,
    description,
    alternates: { canonical: `/services/${id}` },
    openGraph: {
      title: `${service.name} | QuickServices Kashmir`,
      description,
      url: `/services/${id}`,
      images: [{ url: service.image }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${service.name} | QuickServices Kashmir`,
      description,
      images: [service.image],
    },
  };
}

function serviceFaqs(service: Service) {
  return [
    {
      q: `What does ${service.name} include?`,
      a: `This visit covers ${service.details.join(', ').toLowerCase()}. The specialist diagnoses the issue on arrival and confirms the exact scope with you before starting any work.`,
    },
    {
      q: `How much does ${service.name} cost in Kashmir?`,
      a: `Rates start at ₹${service.numericPrice} per ${service.priceUnit}. You pay nothing in advance — the final amount is confirmed before the job and paid only after the work is completed.`,
    },
    {
      q: 'How quickly can a specialist reach me?',
      a: `${service.eta}. We dispatch background-checked specialists across Srinagar, Handwara, Kupwara, and Baramulla.`,
    },
    {
      q: 'Is the booking verified and safe?',
      a: 'Yes. Every booking is confirmed with a one-time password (OTP) sent to your registered email inbox, so no unauthorized order can be placed in your name.',
    },
  ];
}

export default async function ServiceDetailPage({ params }: { params: Promise<Params> }) {
  const { id } = await params;
  const service = servicesById[id];
  if (!service) notFound();

  const faqs = serviceFaqs(service);
  const whatsappHref = `https://wa.me/919682645127?text=${encodeURIComponent(
    `Hi QuickServices, I want to book ${service.name}.`,
  )}`;

  const serviceSchema = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: service.name,
    description: service.description,
    serviceType: service.category,
    provider: { '@id': `${SITE_URL}/#business` },
    areaServed: { '@type': 'State', name: 'Jammu and Kashmir' },
    offers: {
      '@type': 'Offer',
      price: service.numericPrice,
      priceCurrency: 'INR',
      url: `${SITE_URL}/services/${service.id}`,
      availability: 'https://schema.org/InStock',
    },
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceSchema) }}
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8">
        <Breadcrumbs items={[{ name: 'Services', href: '/services' }, { name: service.name }]} />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* Main column */}
          <div className="min-w-0 space-y-8">
            <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
              <div className="relative h-56 sm:h-72 w-full">
                <Image
                  src={service.image}
                  alt={service.name}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 640px"
                  className="object-cover"
                />
              </div>
              <div className="p-6 sm:p-8">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 font-semibold text-blue-700">
                    {service.icon} {service.category}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" /> Background-checked pros
                  </span>
                </div>
                <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
                  {service.name}
                </h1>
                <p className="mt-2 text-sm sm:text-base leading-7 text-slate-600">{service.description}</p>
                <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500">
                  <Clock3 className="h-4 w-4" /> {service.eta}
                </p>
              </div>
            </div>

            {/* What's included */}
            <section className="rounded-3xl bg-white p-6 sm:p-8 shadow-sm ring-1 ring-slate-200">
              <h2 className="text-lg font-bold text-slate-950">What&apos;s included</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {service.details.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    {item}
                  </li>
                ))}
                <li className="flex items-start gap-2 text-sm text-slate-700">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  On-site diagnosis &amp; scope confirmation
                </li>
                <li className="flex items-start gap-2 text-sm text-slate-700">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  No advance payment — pay after the job
                </li>
              </ul>
            </section>

            {/* Price breakdown */}
            <section className="rounded-3xl bg-white p-6 sm:p-8 shadow-sm ring-1 ring-slate-200">
              <h2 className="text-lg font-bold text-slate-950">Transparent price breakdown</h2>
              <div className="mt-4 divide-y divide-slate-100 text-sm">
                <div className="flex items-center justify-between py-3">
                  <span className="text-slate-600">Base service charge (per {service.priceUnit})</span>
                  <span className="font-mono font-bold text-slate-950">₹{service.numericPrice}</span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-slate-600">Advance payment</span>
                  <span className="font-mono font-bold text-emerald-600">₹0</span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-slate-600">Spare parts / materials (if needed)</span>
                  <span className="font-medium text-slate-500">Quoted before use</span>
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Final pricing is confirmed by the specialist on arrival. No hidden visit fees.
              </p>
            </section>

            {/* Coverage */}
            <section className="rounded-3xl bg-white p-6 sm:p-8 shadow-sm ring-1 ring-slate-200">
              <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-950">
                <MapPin className="h-5 w-5 text-blue-600" /> Where we serve
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                {service.name} is available across Srinagar, Handwara, Kupwara, Baramulla and nearby
                areas of Jammu &amp; Kashmir with same-day dispatch on most requests.
              </p>
            </section>

            {/* Reviews — honest empty state until real reviews exist */}
            <section className="rounded-3xl bg-white p-6 sm:p-8 shadow-sm ring-1 ring-slate-200">
              <h2 className="text-lg font-bold text-slate-950">Customer reviews</h2>
              {(service.rating ?? 0) > 0 && (service.reviewsCount ?? 0) > 0 ? (
                <p className="mt-3 text-sm text-slate-600">
                  Rated {service.rating!.toFixed(1)} out of 5 from {service.reviewsCount} verified customer
                  {service.reviewsCount! > 1 ? 's' : ''}.
                </p>
              ) : (
                <p className="mt-3 text-sm text-slate-500">
                  No customer reviews for this service yet. We only publish genuine reviews from completed
                  bookings — check back after your first visit.
                </p>
              )}
            </section>

            {/* FAQs */}
            <section className="rounded-3xl bg-white p-6 sm:p-8 shadow-sm ring-1 ring-slate-200">
              <h2 className="text-lg font-bold text-slate-950">Frequently asked questions</h2>
              <div className="mt-4 space-y-4">
                {faqs.map((faq) => (
                  <div key={faq.q}>
                    <p className="text-sm font-semibold text-slate-900">{faq.q}</p>
                    <p className="mt-1 text-sm leading-6 text-slate-600">{faq.a}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Sticky booking card */}
          <aside className="min-w-0 lg:sticky lg:top-24 h-fit space-y-3 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <div className="flex items-end gap-1">
              <IndianRupee className="mb-1 h-5 w-5 text-slate-900" />
              <span className="text-3xl font-extrabold text-slate-950">{service.numericPrice}</span>
              <span className="mb-1 text-sm text-slate-500">/ {service.priceUnit}</span>
            </div>
            <p className="text-xs text-slate-500">Upfront rate · ₹0 advance · pay after the job</p>

            <Link
              href={`/booking?service=${service.id}`}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-amber-500/25 transition hover:bg-amber-600 active:scale-95"
            >
              Book Now <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <MessageCircle className="h-4 w-4 text-emerald-600" /> WhatsApp us
            </a>
            <a
              href={`tel:${SUPPORT_PHONE}`}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <Phone className="h-4 w-4 text-blue-600" /> {SUPPORT_PHONE_DISPLAY}
            </a>

            <ul className="mt-3 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
              <li className="flex items-center gap-2">
                <BadgeCheck className="h-4 w-4 text-blue-600" /> OTP-verified booking
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" /> Background-checked specialists
              </li>
              <li className="flex items-center gap-2">
                <Clock3 className="h-4 w-4 text-slate-500" /> {service.eta}
              </li>
            </ul>
          </aside>
        </div>
      </div>
    </div>
  );
}
