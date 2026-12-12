import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Become a Service Provider in Kashmir',
  description:
    'Join QuickServices as a verified plumber, electrician, cleaner, or appliance technician in Handwara, Kupwara, Srinagar & Kashmir. Get more local doorstep jobs with flexible scheduling and OTP-confirmed bookings.',
  alternates: {
    canonical: '/providers',
  },
  openGraph: {
    title: 'Become a Service Provider in Kashmir | QuickServices',
    description:
      'Register your trade with QuickServices and receive verified home-service jobs across Handwara, Kupwara, and Srinagar.',
    url: '/providers',
  },
};

export default function ProvidersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
