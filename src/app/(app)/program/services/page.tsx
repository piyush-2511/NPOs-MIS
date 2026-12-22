import { redirect } from 'next/navigation';

/** "Services" in the menu opens the scheduled services. */
export default function ServicesPage() {
  redirect('/program/services/scheduled');
}
