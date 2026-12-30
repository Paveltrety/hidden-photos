import dynamic from 'next/dynamic';
import Head from 'next/head';

const PhotoCalendar = dynamic(() => import('@/components/PhotoCalendar'), {
  ssr: false,
  loading: () => <main className="screen-center"><span className="spinner" role="status" aria-label="Загрузка" /></main>,
});

export default function Home() {
  return (
    <>
      <Head><title>Январь</title><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" key="viewport" /></Head>
      <PhotoCalendar />
    </>
  );
}
