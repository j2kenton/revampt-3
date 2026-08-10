import { redirect } from 'next/navigation';

/** The reading-list builder is the app for now, so the home page is it. */
export default function Home() {
  redirect('/orders');
}
