import { notFound } from 'next/navigation';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: '404'
};
export default function CatchAllNotFound() {
  notFound();
}
