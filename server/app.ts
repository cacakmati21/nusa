import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import type {Request, Response} from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';

dotenv.config();

const IS_SERVERLESS = Boolean(
  process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.NOW_REGION
);

const PROJECT_DATA_DIR = path.resolve(process.cwd(), '.data');
const PROJECT_MEDIA_DIR = path.join(PROJECT_DATA_DIR, 'media');

function resolveWritableDataDir(): string {
  const projectDataDir = PROJECT_DATA_DIR;
  if (!IS_SERVERLESS) {
    try {
      if (!fs.existsSync(projectDataDir)) {
        fs.mkdirSync(projectDataDir, {recursive: true});
      }
      fs.accessSync(projectDataDir, fs.constants.W_OK);
      return projectDataDir;
    } catch {
      // Fall through to writable temporary directory on read-only hosts
    }
  }

  const tmpDir = path.join(os.tmpdir(), 'jelajah-hsu-data');
  if (!fs.existsSync(tmpDir)) {
    fs.mkdirSync(tmpDir, {recursive: true});
  }
  for (const fname of ['events.json', 'places.json', 'reviews.json']) {
    const src = path.join(projectDataDir, fname);
    const dest = path.join(tmpDir, fname);
    if (!fs.existsSync(dest) && fs.existsSync(src)) {
      try {
        fs.copyFileSync(src, dest);
      } catch {
        // Fallback to INITIAL_* seed
      }
    }
  }
  return tmpDir;
}

const DATA_DIR = resolveWritableDataDir();
const MEDIA_DIR = path.join(DATA_DIR, 'media');
const REVIEWS_FILE = path.join(DATA_DIR, 'reviews.json');
const EVENTS_FILE = path.join(DATA_DIR, 'events.json');
const PLACES_FILE = path.join(DATA_DIR, 'places.json');

export interface CommunityReview {
  id: string;
  placeId: string;
  placeName: string;
  authorName: string;
  rating: number;
  comment: string;
  visitMode: 'wisata' | 'olahraga';
  createdAt: string;
}

export interface PeriodicEvent {
  id: string;
  title: string;
  summary: string;
  content: string;
  category: 'Wisata' | 'Olahraga Publik' | 'Komunitas';
  frequency: 'Mingguan' | 'Bulanan' | 'Tahunan';
  eventDate: string;
  locationLabel: string;
  participantsCount: number;
  organizer: string;
  imageUrl: string;
  highlights: string[];
  sourceUrl?: string;
  sourceLabel?: string;
  displayMode?: 'media-and-text' | 'image-only' | 'text-only';
}

export interface PhotoAttribution {
  displayName: string;
  uri?: string;
}

export interface StoredPlaceRecord {
  id: string;
  name: string;
  address: string;
  location: {lat: number; lng: number};
  category: 'wisata' | 'olahraga';
  subCategory: string;
  primaryTypeDisplayName?: string;
  businessStatus: 'OPERATIONAL' | 'CLOSED_TEMPORARILY' | 'CLOSED_PERMANENTLY';
  editorialSummary?: string;
  openingHoursSummary?: string;
  weekdayDescriptions?: string[];
  nationalPhoneNumber?: string;
  websiteUri?: string;
  photoUrl?: string;
  photoUrls?: string[];
  photoAttribution?: PhotoAttribution | null;
  photoAttributions?: PhotoAttribution[];
  facilityHighlights?: string[];
  cachedAt: string;
  isAdminManaged: boolean;
  kecamatanId: string;
  kecamatanName: string;
  villageLabel?: string;
}

const INITIAL_EVENTS: PeriodicEvent[] = [
  {
    id: 'evt-1796269070886-5sfn',
    title: 'Pemerintah Kabupaten Hulu Sungai Utara mengucapkan Selamat Hari Jadi ke-76 Kabupaten Hulu Sungai Selatan',
    summary:
      'Pemerintah Kabupaten Hulu Sungai Utara mengucapkan Selamat Hari Jadi ke-76 Kabupaten Hulu Sungai Selatan dengan tema "Semangat Bersama Membangun Hulu Sungai Selatan".',
    content:
      'Pemerintah Kabupaten Hulu Sungai Utara mengucapkan Selamat Hari Jadi ke-76 Kabupaten Hulu Sungai Selatan.\n\nDengan mengusung tema "Semangat Bersama Membangun Hulu Sungai Selatan", semoga dengan semangat hari jadi ini Hulu Sungai Selatan semakin memperkuat kebersamaan, persatuan, dan semangat gotong royong dalam mewujudkan Kabupaten Hulu Sungai Selatan yang semakin maju, sejahtera, dan berdaya saing.\n\n#HariJadiHSS76 #HuluSungaiSelatan #HSUBangkit',
    category: 'Komunitas',
    frequency: 'Bulanan',
    eventDate: '2026-12-01',
    locationLabel: 'Kab. Hulu Sungai Utara',
    participantsCount: 0,
    organizer: 'BAGIAN PROTOKOL & KOMUNIKASI PIMPINAN SETDA HSU (@prokopimhsu)',
    imageUrl: '/src/assets/images/event_desa_wisata_1796264325324.jpg',
    highlights: ['Dokumentasi kegiatan dari rujukan berita resmi daerah'],
    sourceUrl: 'https://www.instagram.com/prokopimhsu/p/Dgbe423TXOl/',
    sourceLabel: 'Instagram @prokopimhsu',
    displayMode: 'media-and-text',
  },
  {
    id: 'evt-pariwisatahsu-Df1eYhlJmus',
    title: 'Focus Group Discussion (FGD) Fasilitasi Pendirian LSP P1 dan P3 di Bidang Pariwisata Tahun 2026',
    summary:
      'Dinas Pariwisata (Dispar) Provinsi Kalsel memfasilitasi pendirian Lembaga Sertifikasi Profesi (LSP) P1 dan P3 untuk memperluas akses sertifikasi kompetensi tenaga kerja pariwisata.',
    content:
      '16 November 2026, Fave Hotel Banjarmasin — Dinas Pariwisata (Dispar) Provinsi Kalimantan Selatan (Kalsel) terus berupaya meningkatkan kualitas sumber daya manusia (SDM) sektor pariwisata dan ekonomi kreatif melalui fasilitasi pendirian Lembaga Sertifikasi Profesi (LSP) Pihak Pertama (P1) dan Pihak Ketiga (P3). Upaya tersebut dilakukan untuk memperluas akses sertifikasi kompetensi bagi tenaga kerja pariwisata sekaligus mendorong lahirnya SDM yang profesional dan berdaya saing di Banua.',
    category: 'Wisata',
    frequency: 'Bulanan',
    eventDate: '2026-11-16',
    locationLabel: 'Fave Hotel Banjarmasin',
    participantsCount: 60,
    organizer: 'Bidang Pariwisata Kab. HSU (@pariwisatahsu)',
    imageUrl: '/api/media/c50036bdc4bdfcbc.jpg',
    highlights: [
      'Fasilitasi pendirian Lembaga Sertifikasi Profesi (LSP) P1 dan P3 sektor pariwisata',
      'Perluasan akses sertifikasi kompetensi tenaga kerja pariwisata dan ekonomi kreatif di Kalimantan Selatan',
    ],
    sourceUrl: 'https://www.instagram.com/pariwisatahsu/p/Df1eYhlJmus/',
    sourceLabel: 'Instagram @pariwisatahsu',
    displayMode: 'media-and-text',
  },
  {
    id: 'evt-pariwisatahsu-Df1eW8Up4kK',
    title: 'Penguatan Program dan Kelembagaan Ekonomi Kreatif Kalimantan Selatan Tahun 2026',
    summary:
      'Staf Bidang Pariwisata Kab. HSU menghadiri penguatan program dan kelembagaan Ekraf Kalsel 2026 bersama Kemenekraf, Bappeda, dan Biro Organisasi Provinsi Kalsel.',
    content:
      '13 November 2026, Grand Maya Hotel — Staf Bidang Pariwisata menghadiri kegiatan Penguatan Program dan Kelembagaan Ekraf Kalsel 2026. Kegiatan ini menghadirkan sejumlah narasumber, di antaranya perwakilan Kementerian Ekonomi Kreatif (Kemenekraf), Badan Perencanaan Pembangunan Daerah (Bappeda), serta Biro Organisasi Provinsi Kalsel. Pembahasan difokuskan pada penguatan fungsi kelembagaan agar mampu mendukung pengembangan potensi ekonomi kreatif di masing-masing daerah.',
    category: 'Komunitas',
    frequency: 'Bulanan',
    eventDate: '2026-11-13',
    locationLabel: 'Grand Maya Hotel',
    participantsCount: 50,
    organizer: 'Bidang Pariwisata Kab. HSU (@pariwisatahsu)',
    imageUrl: '/api/media/4ba935f5a9b1a674.jpg',
    highlights: [
      'Narasumber dari Kementerian Ekonomi Kreatif (Kemenekraf), Bappeda, dan Biro Organisasi Provinsi Kalsel',
      'Penguatan fungsi kelembagaan untuk pengembangan ekonomi kreatif daerah',
    ],
    sourceUrl: 'https://www.instagram.com/pariwisatahsu/p/Df1eW8Up4kK/',
    sourceLabel: 'Instagram @pariwisatahsu',
    displayMode: 'media-and-text',
  },
  {
    id: 'evt-pariwisatahsu-Df1gEaeJ83k',
    title: 'Festival Negara Dipa (NADIFEST) Tahun 2026: "Miracle of Badudus" di Candi Agung Amuntai',
    summary:
      'Dinas Kepemudaan, Olahraga dan Pariwisata Kab. HSU bekerja sama dengan Yayasan Sanggar Air HSU sukses menggelar Nadifest 2026 bertajuk "Miracle of Badudus".',
    content:
      '8 November 2026, Candi Agung Amuntai — Dinas Kepemudaan, Olahraga dan Pariwisata Kab. HSU bekerja sama dengan Yayasan Sanggar Air HSU sukses menggelar Nadifest 2026 bertajuk "Miracle of Badudus". Acara ini dihadiri perwakilan dari Kesultanan Banjar, Wakil Bupati Hulu Sungai Utara, Sekretaris Daerah, Ketua DPRD HSU, serta Forkopimda. Festival adat dan budaya ini menjadi ruang pelestarian sekaligus promosi warisan sejarah dan kearifan lokal Kalimantan Selatan.',
    category: 'Wisata',
    frequency: 'Tahunan',
    eventDate: '2026-11-08',
    locationLabel: 'Candi Agung, Amuntai Tengah',
    participantsCount: 1850,
    organizer: 'Disporapar Kab. HSU (@pariwisatahsu)',
    imageUrl: '/api/media/590ab0ef43978491.jpg',
    highlights: [
      'Digelar pada 8 November 2026 di kawasan Candi Agung Amuntai bersama Yayasan Sanggar Air HSU',
      'Dihadiri perwakilan Kesultanan Banjar, Wakil Bupati HSU, Sekda, Ketua DPRD HSU, dan Forkopimda',
      'Pelestarian tradisi Badudus serta promosi warisan sejarah dan kearifan lokal Kalimantan Selatan',
    ],
    sourceUrl: 'https://www.instagram.com/pariwisatahsu/p/Df1gEaeJ83k/',
    sourceLabel: 'Instagram @pariwisatahsu',
    displayMode: 'media-and-text',
  },
  {
    id: 'evt-pariwisatahsu-Df1eUmipCZM',
    title: 'Rapat Pemantapan Lintas Sektor Nagara Dipa Festival (NADI FEST) Tahun 2026',
    summary:
      'Kadisporapar Kab. HSU bersama Kabid Pariwisata dan dinas terkait menggelar rapat pemantapan kegiatan Nadi Fest 2026 bersama Yayasan Sanggar Air HSU.',
    content:
      '5 November 2026, Ruang Bidang Pariwisata — Kadisporapar Kab. HSU beserta Kabid Pariwisata, staf, dan perwakilan dinas-dinas terkait melaksanakan rapat pemantapan kegiatan Nadi Fest 2026 bersama pihak penyelenggara yaitu Yayasan Sanggar Air HSU. Hal ini dilaksanakan agar kegiatan berjalan lancar dan aman, dengan rencana keterlibatan puluhan peserta Badudus, peserta dan seniman tari dari Kab/kota, serta tamu terhormat dari Kesultanan Banjar.',
    category: 'Komunitas',
    frequency: 'Tahunan',
    eventDate: '2026-11-05',
    locationLabel: 'Ruang Bidang Pariwisata, Amuntai',
    participantsCount: 40,
    organizer: 'Bidang Pariwisata Kab. HSU (@pariwisatahsu)',
    imageUrl: '/api/media/248d6c873f488232.jpg',
    highlights: [
      'Koordinasi lintas sektor bersama Yayasan Sanggar Air HSU dan dinas terkait',
      'Persiapan puluhan peserta Badudus, seniman tari kabupaten/kota, serta tamu Kesultanan Banjar',
    ],
    sourceUrl: 'https://www.instagram.com/pariwisatahsu/p/Df1eUmipCZM/',
    sourceLabel: 'Instagram @pariwisatahsu',
    displayMode: 'media-and-text',
  },
  {
    id: 'evt-pariwisatahsu-Df1eSCqJOWW',
    title: 'Workshop Penguatan Promosi Pariwisata "Content Creator Naik Kelas"',
    summary:
      'Bidang Pariwisata Kab. HSU mengikutsertakan 11 delegasi Putra Putri Pariwisata dan Pokdarwis HSU dalam workshop pemanfaatan kecerdasan buatan untuk promosi wisata daerah.',
    content:
      '4 November 2026, Hotel Darul Istiqomah HST — Kabid Pariwisata beserta staf menghadiri kegiatan Workshop bertajuk "Content Creator Naik Kelas" dengan mengikutsertakan 11 orang terdiri dari Putra Putri Pariwisata dan Pokdarwis asal Hulu Sungai Utara. Diikuti 60 peserta asal kab/kota, kegiatan ini membekali para content creator, pelaku wisata, serta generasi muda agar mampu memanfaatkan kecerdasan buatan (Artificial Intelligence) dalam membuat konten promosi daerah.',
    category: 'Wisata',
    frequency: 'Bulanan',
    eventDate: '2026-11-04',
    locationLabel: 'Hotel Darul Istiqomah, HST',
    participantsCount: 60,
    organizer: 'Bidang Pariwisata Kab. HSU (@pariwisatahsu)',
    imageUrl: '/api/media/af16197ecf356ece.jpg',
    highlights: [
      'Mengikutsertakan 11 orang dari Putra Putri Pariwisata dan Pokdarwis asal Hulu Sungai Utara',
      'Membekali 60 peserta pelaku wisata dan generasi muda dalam membuat konten promosi daerah',
    ],
    sourceUrl: 'https://www.instagram.com/pariwisatahsu/p/Df1eSCqJOWW/',
    sourceLabel: 'Instagram @pariwisatahsu',
    displayMode: 'media-and-text',
  },
  {
    id: 'evt-pariwisatahsu-Df1eP_npofu',
    title: 'Survey Lokasi Penempatan Rambu & Petunjuk Jalan Destinasi Wisata Kab. HSU',
    summary:
      'Kabid Pariwisata beserta staf mengunjungi titik destinasi wisata terpencil di HSU untuk koordinasi pemasangan 21 papan rambu petunjuk jalan.',
    content:
      '2–5 November 2026, Destinasi Wisata Kab. HSU — Kabid Pariwisata beserta staf berkunjung ke beberapa titik lokasi destinasi wisata yang ada di Hulu Sungai Utara guna memastikan penempatan bersama Juru Pelihara serta izin Kepala Desa setempat untuk pemasangan rambu/petunjuk jalan. Direncanakan ada 21 papan nama yang akan disebar ke beberapa lokasi khususnya destinasi wisata terpencil (kategori desa) untuk memudahkan pengunjung mencari lokasi wisata tersebut.',
    category: 'Wisata',
    frequency: 'Bulanan',
    eventDate: '2026-11-02',
    locationLabel: 'Destinasi Wisata Kab. Hulu Sungai Utara',
    participantsCount: 25,
    organizer: 'Bidang Pariwisata Kab. HSU (@pariwisatahsu)',
    imageUrl: '/api/media/6d475c0b01a0e254.jpg',
    highlights: [
      'Kunjungan lapangan ke situs wisata termasuk Makam Syeich Sulaiman (Pakacangan & Padang Basar, Amuntai)',
      'Rencana penyebaran 21 papan rambu petunjuk jalan untuk destinasi wisata terpencil di Kab. HSU',
    ],
    sourceUrl: 'https://www.instagram.com/pariwisatahsu/p/Df1eP_npofu/',
    sourceLabel: 'Instagram @pariwisatahsu',
    displayMode: 'media-and-text',
  },
  {
    id: 'evt-1796267812352-ex79',
    title: 'Bidang Pariwisata Kab. HSU — Pagelaran Seni, Musik & Harmoni Keberagaman',
    summary:
      'Kegiatan seni dan musik bukan sekadar hiburan, melainkan wadah ekspresi, ruang apresiasi, sekaligus sarana memperkuat rasa persatuan di tengah keberagaman masyarakat.',
    content:
      'Kegiatan seni dan musik bukan sekadar hiburan, melainkan wadah ekspresi, ruang apresiasi, sekaligus sarana memperkuat rasa persatuan di tengah keberagaman masyarakat.\nMelalui seni, kita belajar menghargai perbedaan dan menemukan harmoni di antara keberagaman.\nInilah semangat yang sejalan dengan nilai-nilai Sumpah Pemuda dan cita-cita HSU Bangkit.',
    category: 'Wisata',
    frequency: 'Mingguan',
    eventDate: '2025-10-03',
    locationLabel: 'Kab. Hulu Sungai Utara',
    participantsCount: 50,
    organizer: 'Bidang Pariwisata Kab. HSU (@pariwisatahsu)',
    imageUrl: '/src/assets/images/event_festival_budaya_1796264324463.jpg',
    highlights: ['Dokumentasi kegiatan dari rujukan berita resmi daerah'],
    sourceUrl: 'https://www.instagram.com/pariwisatahsu/p/DPoAXcVD8Kq/',
    sourceLabel: 'Instagram @pariwisatahsu',
    displayMode: 'media-and-text',
  },
];

const INITIAL_PLACES: StoredPlaceRecord[] = [
  {
    id: 'hsu-candi-agung',
    name: 'Candi Agung & Museum Negara Dipa',
    address: 'Jl. Batung Batulis, Sungai Malang, Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.41377, lng: 115.2483},
    category: 'wisata',
    subCategory: 'Sejarah & Budaya',
    primaryTypeDisplayName: 'Sejarah & Budaya',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Peninggalan Kerajaan Negara Dipa abad ke-14; situs bersejarah paling ikonik di Kabupaten Hulu Sungai Utara beserta museum benda purbakala.',
    openingHoursSummary: 'Senin–Minggu, 08.00–17.00 WITA',
    weekdayDescriptions: ['Senin–Minggu: 08.00–17.00 WITA'],
    photoUrl: '/images/places/candi-agung-1.jpg',
    photoUrls: [
      '/images/places/candi-agung-1.jpg',
      '/images/places/candi-agung-2.jpg',
      '/images/places/candi-agung-3.jpg',
    ],
    photoAttribution: {
      displayName: 'Martini Rahman · CC BY-SA 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Candi_Agung_Amuntai.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Martini Rahman · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Candi_Agung_Amuntai.jpg',
      },
      {
        displayName: 'Martini Rahman · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Telaga_Darah_Empu_Mandastana_Candi_Agung_Amuntai.jpg',
      },
      {
        displayName: 'Martini Rahman · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Situs_Tiang_Sembilan_Candi_Agung_Amuntai.jpg',
      },
    ],
    facilityHighlights: ['Area parkir gratis', 'Toilet umum', 'Mushola', 'Gazebo & tempat duduk'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Kel. Sungai Malang',
  },
  {
    id: 'hsu-masjid-attaqwa',
    name: 'Masjid Raya At-Taqwa Amuntai',
    address: 'Jl. Norman Umar, Murung Sari, Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.420313, lng: 115.254589},
    category: 'wisata',
    subCategory: 'Sejarah & Budaya',
    primaryTypeDisplayName: 'Sejarah & Budaya',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Wisata religi utama dengan arsitektur megah dan menjadi landmark kebanggaan Kota Amuntai di Kabupaten Hulu Sungai Utara.',
    openingHoursSummary: 'Buka 24 Jam',
    weekdayDescriptions: ['Setiap Hari: Buka 24 Jam'],
    photoUrl: '/images/places/masjid-attaqwa-1.jpg',
    photoUrls: [
      '/images/places/masjid-attaqwa-1.jpg',
      '/images/places/masjid-attaqwa-2.jpg',
      '/images/places/masjid-attaqwa-3.jpg',
    ],
    photoAttribution: {
      displayName: 'Ezagren (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Masjid_Raya_Amuntai.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Ezagren (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Masjid_Raya_Amuntai.jpg',
      },
      {
        displayName: 'Ilham Mufti Laksono · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Masjid_Raya_At-Taqwa_Amuntai_-_Pintu_Timur.jpg',
      },
      {
        displayName: 'Ilham Mufti Laksono · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Masjid_Raya_At-Taqwa_Amuntai_-_Mihrab.jpg',
      },
    ],
    facilityHighlights: ['Area parkir gratis', 'Toilet umum', 'Akses ramah kursi roda'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Kel. Murung Sari',
  },
  {
    id: 'hsu-museum-rakyat',
    name: 'Museum Rakyat HSU',
    address: 'Kota Amuntai, Kel. Murung Sari, Kec. Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.419442, lng: 115.253853},
    category: 'wisata',
    subCategory: 'Sejarah & Budaya',
    primaryTypeDisplayName: 'Sejarah & Budaya',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Koleksi kehidupan tradisional masyarakat Banjar dan arsip foto-foto lama perkembangan Kota Amuntai di Kabupaten Hulu Sungai Utara.',
    openingHoursSummary: 'Senin–Sabtu, 08.00–16.00 WITA',
    weekdayDescriptions: ['Senin–Sabtu: 08.00–16.00 WITA'],
    photoUrl: '/images/places/museum-banjar.jpg',
    photoUrls: ['/images/places/museum-banjar.jpg', '/images/places/candi-agung-2.jpg'],
    photoAttribution: {
      displayName: 'Khafi Muzakkir · CC BY-SA 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Rumah_Adat_Banjar_Bubungan_Tinggi_1.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Khafi Muzakkir · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Rumah_Adat_Banjar_Bubungan_Tinggi_1.jpg',
      },
      {
        displayName: 'Martini Rahman · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Telaga_Darah_Empu_Mandastana_Candi_Agung_Amuntai.jpg',
      },
    ],
    facilityHighlights: ['Area parkir gratis', 'Spot foto utama', 'Toilet umum'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Kel. Murung Sari',
  },
  {
    id: 'hsu-mesjid-jami-sungai-banar',
    name: 'Mesjid Jami Sungai Banar',
    address: 'Desa Jarang Kuantan, Kec. Amuntai Selatan, Kab. Hulu Sungai Utara',
    location: {lat: -2.43963, lng: 115.241326},
    category: 'wisata',
    subCategory: 'Sejarah & Budaya',
    primaryTypeDisplayName: 'Sejarah & Budaya',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Masjid tua bersejarah di tepian Sungai Negara yang menyimpan nilai arsitektur dan sejarah dakwah Islam masyarakat Banjar di HSU.',
    openingHoursSummary: 'Buka 24 Jam',
    weekdayDescriptions: ['Setiap Hari: Buka 24 Jam'],
    photoUrl: '/images/places/mesjid-banjar.jpg',
    photoUrls: ['/images/places/mesjid-banjar.jpg', '/images/places/masjid-attaqwa-1.jpg'],
    photoAttribution: {
      displayName: 'Ezagren (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Masjid_Pusaka_Banua_Lawas.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Ezagren (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Masjid_Pusaka_Banua_Lawas.jpg',
      },
      {
        displayName: 'Ezagren (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Masjid_Raya_Amuntai.jpg',
      },
    ],
    facilityHighlights: ['Area parkir gratis', 'Toilet umum', 'Mushola'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-selatan',
    kecamatanName: 'Amuntai Selatan',
    villageLabel: 'Desa Jarang Kuantan',
  },
  {
    id: 'hsu-kerbau-rawa-paminggir',
    name: 'Kerbau Rawa (Kalang Hadangan) Paminggir',
    address: 'Kecamatan Paminggir, Kab. Hulu Sungai Utara',
    location: {lat: -2.440285, lng: 115.013983},
    category: 'wisata',
    subCategory: 'Wisata Alam & Rawa',
    primaryTypeDisplayName: 'Wisata Alam & Rawa',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Melihat kawanan kerbau rawa yang hidup dan berenang di perairan rawa menuju kalang hadangan; pemandangan indah saat senja.',
    openingHoursSummary: 'Senin–Minggu, 07.00–18.00 WITA',
    weekdayDescriptions: ['Senin–Minggu: 07.00–18.00 WITA (Waktu terbaik 16.00 WITA)'],
    photoUrl: '/images/places/kerbau-rawa-1.jpg',
    photoUrls: [
      '/images/places/kerbau-rawa-1.jpg',
      '/images/places/kerbau-rawa-2.jpg',
      '/images/places/kerbau-rawa-3.jpg',
    ],
    photoAttribution: {
      displayName: 'Dwi Siaga Wanto, S.Mat · CC BY-SA 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Kerbau_Rawa_Paminggir.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Dwi Siaga Wanto, S.Mat · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Kerbau_Rawa_Paminggir.jpg',
      },
      {
        displayName: 'Herusutimbul · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Menggiring_Kerbau_Rawa_Ke_Kandang.jpg',
      },
      {
        displayName: 'Nabil irfandha · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Kerbau_Rawa_from_Banjarmasin.jpg',
      },
    ],
    facilityHighlights: ['Dermaga / akses perahu', 'Spot foto utama', 'Kantin / UMKM lokal'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'paminggir',
    kecamatanName: 'Paminggir',
    villageLabel: 'Desa Bararawa',
  },
  {
    id: 'hsu-beringin-pulau-damar',
    name: 'Rute Beringin–Pulau Damar (Sunset Rawa)',
    address: 'Desa Beringin–Desa Pulau Damar, Kec. Banjang, Kab. Hulu Sungai Utara',
    location: {lat: -2.430041, lng: 115.34302},
    category: 'wisata',
    subCategory: 'Wisata Alam & Rawa',
    primaryTypeDisplayName: 'Wisata Alam & Rawa',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Spot sunrise dan sunset dengan panorama hamparan rawa luas sepanjang jalur Desa Beringin menuju Pulau Damar di Kecamatan Banjang.',
    openingHoursSummary: 'Buka 24 Jam',
    weekdayDescriptions: ['Setiap Hari: Buka 24 Jam (Terbaik saat fajar & senja)'],
    photoUrl: '/images/places/sunset-rawa.jpg',
    photoUrls: ['/images/places/sunset-rawa.jpg', '/images/places/susur-rawa.jpg'],
    photoAttribution: {
      displayName: 'Pangalau · CC BY-SA 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Luagan_Lalak_Forest_Recreation_Park_visit_2024_17.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Pangalau · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Luagan_Lalak_Forest_Recreation_Park_visit_2024_17.jpg',
      },
      {
        displayName: 'Kang Menyan · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Pulau_Sambujur,_Tampakang.jpg',
      },
    ],
    facilityHighlights: ['Spot foto utama', 'Area parkir gratis'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'banjang',
    kecamatanName: 'Banjang',
    villageLabel: 'Desa Pulau Damar',
  },
  {
    id: 'hsu-danau-caramin',
    name: 'Danau Caramin',
    address: 'Desa Pinang Habang, Kec. Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.526596, lng: 115.242268},
    category: 'wisata',
    subCategory: 'Wisata Alam & Rawa',
    primaryTypeDisplayName: 'Wisata Alam & Rawa',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Danau alami yang tenang dengan pantulan air jernih dan suasana pedesaan asri untuk bersantai di Desa Pinang Habang.',
    openingHoursSummary: 'Senin–Minggu, 06.00–18.00 WITA',
    weekdayDescriptions: ['Senin–Minggu: 06.00–18.00 WITA'],
    photoUrl: '/images/places/danau-kalimantan.jpg',
    photoUrls: [
      '/images/places/danau-kalimantan.jpg',
      '/src/assets/images/event_desa_wisata_1796264325324.jpg',
    ],
    photoAttribution: {
      displayName: 'Ilham Mufti Laksono · CC BY-SA 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Danau_Malawen.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Ilham Mufti Laksono · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Danau_Malawen.jpg',
      },
    ],
    facilityHighlights: ['Spot foto utama', 'Area parkir gratis'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Desa Pinang Habang',
  },
  {
    id: 'hsu-ekowisata-paminggir',
    name: 'Ekowisata Susur Rawa Paminggir',
    address: 'Kecamatan Paminggir, Kab. Hulu Sungai Utara',
    location: {lat: -2.524192, lng: 114.860128},
    category: 'wisata',
    subCategory: 'Wisata Alam & Rawa',
    primaryTypeDisplayName: 'Wisata Alam & Rawa',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Susur rawa dengan perahu kelotok menyusuri perkampungan perairan dan hamparan rawa khas Hulu Sungai Utara.',
    openingHoursSummary: 'Senin–Minggu, 06.30–17.30 WITA',
    weekdayDescriptions: ['Senin–Minggu: 06.30–17.30 WITA'],
    photoUrl: '/images/places/susur-rawa.jpg',
    photoUrls: ['/images/places/susur-rawa.jpg', '/images/places/kerbau-rawa-2.jpg'],
    photoAttribution: {
      displayName: 'Kang Menyan · CC BY-SA 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Pulau_Sambujur,_Tampakang.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Kang Menyan · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Pulau_Sambujur,_Tampakang.jpg',
      },
      {
        displayName: 'Herusutimbul · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Menggiring_Kerbau_Rawa_Ke_Kandang.jpg',
      },
    ],
    facilityHighlights: ['Dermaga / akses perahu', 'Spot foto utama'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'paminggir',
    kecamatanName: 'Paminggir',
    villageLabel: 'Desa Paminggir',
  },
  {
    id: 'hsu-wisata-itik-alabio',
    name: 'Wisata Itik Alabio',
    address: 'Desa Mamar, Kec. Amuntai Selatan, Kab. Hulu Sungai Utara',
    location: {lat: -2.413427, lng: 115.22396},
    category: 'wisata',
    subCategory: 'Budaya & Kerajinan',
    primaryTypeDisplayName: 'Budaya & Kerajinan',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Pusat pengembangbiakan dan penetasan itik Alabio, satwa unggas endemik yang menjadi ikon Kabupaten Hulu Sungai Utara.',
    openingHoursSummary: 'Senin–Minggu, 07.00–17.00 WITA',
    weekdayDescriptions: ['Senin–Minggu: 07.00–17.00 WITA'],
    photoUrl: '/images/places/itik-alabio-2.jpg',
    photoUrls: ['/images/places/itik-alabio-2.jpg', '/images/places/itik-alabio-1.jpg'],
    photoAttribution: {
      displayName: 'Ilham Mufti Laksono · CC BY-SA 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Tugu_Itik_Alabio_Amuntai_002.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Ilham Mufti Laksono · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Tugu_Itik_Alabio_Amuntai_002.jpg',
      },
      {
        displayName: 'Ilham Mufti Laksono · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Tugu_Itik_Alabio_Amuntai_001.jpg',
      },
    ],
    facilityHighlights: ['Area parkir gratis', 'Kantin / UMKM lokal'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-selatan',
    kecamatanName: 'Amuntai Selatan',
    villageLabel: 'Desa Mamar',
  },
  {
    id: 'hsu-desa-wisata-banyu-hirang',
    name: 'Desa Wisata Banyu Hirang — Pusat Kerajinan',
    address: 'Desa Banyu Hirang, Kec. Amuntai Selatan, Kab. Hulu Sungai Utara',
    location: {lat: -2.422289, lng: 115.208999},
    category: 'wisata',
    subCategory: 'Budaya & Kerajinan',
    primaryTypeDisplayName: 'Budaya & Kerajinan',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Sentra kerajinan tikar, anyaman purun, rotan, dan eceng gondok (ilung) dengan pengalaman belajar langsung bersama perajin lokal.',
    openingHoursSummary: 'Senin–Sabtu, 08.00–17.00 WITA',
    weekdayDescriptions: ['Senin–Sabtu: 08.00–17.00 WITA'],
    photoUrl: '/images/places/anyaman-purun.jpg',
    photoUrls: ['/images/places/anyaman-purun.jpg', '/images/places/pasar-kerajinan-1.jpg'],
    photoAttribution: {
      displayName: 'Diranputri12 · CC BY 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Anyaman_Tikar_Purun.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Diranputri12 · CC BY 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Anyaman_Tikar_Purun.jpg',
      },
      {
        displayName: 'Ezagren · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Pasar_Kerajinan_Amuntai_001.jpg',
      },
    ],
    facilityHighlights: ['Area parkir gratis', 'Kantin / UMKM lokal', 'Spot foto utama'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-selatan',
    kecamatanName: 'Amuntai Selatan',
    villageLabel: 'Desa Banyu Hirang',
  },
  {
    id: 'hsu-pasar-wadai',
    name: 'Pasar Wadai',
    address: 'Jl. Abdul Aziz, Amuntai, Kec. Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.421395, lng: 115.260619},
    category: 'wisata',
    subCategory: 'Budaya & Kerajinan',
    primaryTypeDisplayName: 'Budaya & Kerajinan',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Pusat oleh-oleh dan aneka kue tradisional khas Banjar (wadai Banjar) yang legendaris di kawasan pasar Kota Amuntai.',
    openingHoursSummary: 'Senin–Minggu, 06.00–17.00 WITA',
    weekdayDescriptions: ['Senin–Minggu: 06.00–17.00 WITA'],
    photoUrl: '/images/places/wadai-banjar.jpg',
    photoUrls: ['/images/places/wadai-banjar.jpg', '/images/places/pasar-kerajinan-2.jpg'],
    photoAttribution: {
      displayName: 'Astari28 · CC BY-SA 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Aneka_Kudapan_Banjar.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Astari28 · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Aneka_Kudapan_Banjar.jpg',
      },
      {
        displayName: 'Ezagren · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Pasar_Kerajinan_Amuntai_002.jpg',
      },
    ],
    facilityHighlights: ['Kantin / UMKM lokal', 'Area parkir gratis'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Kel. Antasari',
  },
  {
    id: 'hsu-pasar-subuh-anyaman',
    name: 'Pasar Subuh Kerajinan Anyaman',
    address: 'Jl. Basuki Rahmat, Murung Sari, Kec. Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.418389, lng: 115.255942},
    category: 'wisata',
    subCategory: 'Budaya & Kerajinan',
    primaryTypeDisplayName: 'Budaya & Kerajinan',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Pasar pagi unik tempat bertemunya perajin dan pembeli produk anyaman tradisional khas warga Hulu Sungai Utara sejak dini hari.',
    openingHoursSummary: 'Senin–Minggu, 04.30–11.00 WITA',
    weekdayDescriptions: ['Senin–Minggu: 04.30–11.00 WITA'],
    photoUrl: '/images/places/pasar-kerajinan-1.jpg',
    photoUrls: [
      '/images/places/pasar-kerajinan-1.jpg',
      '/images/places/pasar-kerajinan-2.jpg',
      '/images/places/anyaman-purun.jpg',
    ],
    photoAttribution: {
      displayName: 'Ezagren · CC BY-SA 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Pasar_Kerajinan_Amuntai_001.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Ezagren · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Pasar_Kerajinan_Amuntai_001.jpg',
      },
      {
        displayName: 'Ezagren · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Pasar_Kerajinan_Amuntai_002.jpg',
      },
      {
        displayName: 'Diranputri12 · CC BY 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Anyaman_Tikar_Purun.jpg',
      },
    ],
    facilityHighlights: ['Area parkir gratis', 'Kantin / UMKM lokal'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Kel. Murung Sari',
  },
  {
    id: 'hsu-taman-putri-junjung-buih',
    name: 'Taman Puri Junjung Buih',
    address: 'Jl. Ahmad Yani, Murung Sari, Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.418875, lng: 115.256495},
    category: 'wisata',
    subCategory: 'Taman & Rekreasi Kota',
    primaryTypeDisplayName: 'Taman & Rekreasi Kota',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Taman kota yang asri dan nyaman di pusat Amuntai Tengah dengan area bermain anak, bangku santai, dan pepohonan rindang.',
    openingHoursSummary: 'Senin–Minggu, 06.00–22.00 WITA',
    weekdayDescriptions: ['Senin–Minggu: 06.00–22.00 WITA'],
    photoUrl: '/images/places/taman-junjung-buih.jpg',
    photoUrls: ['/images/places/taman-junjung-buih.jpg', '/images/places/siring-amuntai-1.jpg'],
    photoAttribution: {
      displayName: 'Ezagren · CC BY-SA 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Taman_Putri_Junjung_Buih_Amuntai.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Ezagren · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Taman_Putri_Junjung_Buih_Amuntai.jpg',
      },
      {
        displayName: 'Ilham Mufti Laksono · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Siring_Kota_Amuntai.jpg',
      },
    ],
    facilityHighlights: ['Gazebo & tempat duduk', 'Kantin / UMKM lokal', 'Spot foto utama'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Kel. Murung Sari',
  },
  {
    id: 'hsu-monumen-itik-alabio',
    name: 'Monumen Itik Alabio',
    address: 'Jl. Patmaraga, Murung Sari, Kec. Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.41996, lng: 115.252948},
    category: 'wisata',
    subCategory: 'Taman & Rekreasi Kota',
    primaryTypeDisplayName: 'Taman & Rekreasi Kota',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Patung ikonik maskot daerah Kabupaten Hulu Sungai Utara yang berdiri di persimpangan strategis pusat Kota Amuntai.',
    openingHoursSummary: 'Buka 24 Jam',
    weekdayDescriptions: ['Setiap Hari: Buka 24 Jam'],
    photoUrl: '/images/places/itik-alabio-monumen.jpg',
    photoUrls: ['/images/places/itik-alabio-monumen.jpg', '/images/places/itik-alabio-1.jpg'],
    photoAttribution: {
      displayName: 'Ezagren · CC BY-SA 3.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Itik_Alabio_Amuntai_Monument.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Ezagren · CC BY-SA 3.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Itik_Alabio_Amuntai_Monument.jpg',
      },
      {
        displayName: 'Ilham Mufti Laksono · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Tugu_Itik_Alabio_Amuntai_001.jpg',
      },
    ],
    facilityHighlights: ['Spot foto utama', 'Kantin / UMKM lokal'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Kel. Murung Sari',
  },
  {
    id: 'hsu-siring-amuntai',
    name: 'Siring Itik — Tepian Sungai Nagara',
    address: 'Samping Jembatan Paliwara, Murung Sari, Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.419525, lng: 115.252676},
    category: 'wisata',
    subCategory: 'Taman & Rekreasi Kota',
    primaryTypeDisplayName: 'Taman & Rekreasi Kota',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Area rekreasi tepian Sungai Nagara dekat Jembatan Paliwara yang ramai saat senja dan menjadi lokasi lomba perahu naga daerah.',
    openingHoursSummary: 'Buka 24 Jam',
    weekdayDescriptions: ['Setiap Hari: Buka 24 Jam'],
    photoUrl: '/images/places/siring-amuntai-1.jpg',
    photoUrls: [
      '/images/places/siring-amuntai-1.jpg',
      '/images/places/siring-amuntai-2.jpg',
      '/images/places/jembatan-paliwara.jpg',
    ],
    photoAttribution: {
      displayName: 'Ilham Mufti Laksono · CC BY-SA 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Siring_Kota_Amuntai.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Ilham Mufti Laksono · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Siring_Kota_Amuntai.jpg',
      },
      {
        displayName: 'Ezagren (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Siring_Tepi_Sungai_Negara,_Amuntai.jpg',
      },
      {
        displayName: 'Ezagren (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Jembatan_Paliwara.jpg',
      },
    ],
    facilityHighlights: ['Area parkir gratis', 'Kantin / UMKM lokal', 'Spot foto utama'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Kel. Murung Sari',
  },
  {
    id: 'hsu-hutan-kota-amuntai',
    name: 'Hutan Kota Amuntai',
    address: 'Jl. Empu Mandastana, Sungai Malang, Kec. Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.415382, lng: 115.248733},
    category: 'wisata',
    subCategory: 'Taman & Rekreasi Kota',
    primaryTypeDisplayName: 'Taman & Rekreasi Kota',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Ruang terbuka hijau kota di kawasan Sungai Malang untuk berjalan santai, berolahraga ringan, dan menikmati udara sejuk pepohonan.',
    openingHoursSummary: 'Senin–Minggu, 06.00–18.00 WITA',
    weekdayDescriptions: ['Senin–Minggu: 06.00–18.00 WITA'],
    photoUrl: '/images/places/hutan-kota.jpg',
    photoUrls: ['/images/places/hutan-kota.jpg', '/images/places/taman-junjung-buih.jpg'],
    photoAttribution: {
      displayName: 'Aswandi12345 · CC BY-SA 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Taman_hutan_lindung.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Aswandi12345 · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Taman_hutan_lindung.jpg',
      },
      {
        displayName: 'Ezagren · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Taman_Putri_Junjung_Buih_Amuntai.jpg',
      },
    ],
    facilityHighlights: ['Area parkir gratis', 'Gazebo & tempat duduk'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Kel. Sungai Malang',
  },
  {
    id: 'hsu-monumen-perjuangan-hsu',
    name: 'Monumen Perjuangan Rakyat HSU',
    address: 'Jl. Basuki Rahmat, Murung Sari, Kec. Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.41816, lng: 115.254624},
    category: 'wisata',
    subCategory: 'Taman & Rekreasi Kota',
    primaryTypeDisplayName: 'Taman & Rekreasi Kota',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Tempat bersejarah berupa tugu monumen perjuangan rakyat Hulu Sungai Utara di pusat Kota Amuntai.',
    openingHoursSummary: 'Buka 24 Jam',
    weekdayDescriptions: ['Setiap Hari: Buka 24 Jam'],
    photoUrl: '/images/places/monumen-perjuangan.jpg',
    photoUrls: ['/images/places/monumen-perjuangan.jpg', '/images/places/taman-junjung-buih.jpg'],
    photoAttribution: {
      displayName: 'Ilham Mufti Laksono · CC BY-SA 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Tugu_Sholawat_Amuntai.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Ilham Mufti Laksono · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Tugu_Sholawat_Amuntai.jpg',
      },
      {
        displayName: 'Ezagren · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Taman_Putri_Junjung_Buih_Amuntai.jpg',
      },
    ],
    facilityHighlights: ['Spot foto utama', 'Akses ramah kursi roda'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Kel. Murung Sari',
  },
  {
    id: 'hsu-kolam-renang-tirta-agung',
    name: 'Kolam Renang Tirta Agung Suryanata',
    address: 'Desa Sungai Karias, Kec. Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.427272, lng: 115.263782},
    category: 'wisata',
    subCategory: 'Taman & Rekreasi Kota',
    primaryTypeDisplayName: 'Taman & Rekreasi Kota',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Wahana rekreasi air dan kolam renang keluarga di kawasan Stadion Karias, Desa Sungai Karias, Amuntai Tengah.',
    openingHoursSummary: 'Selasa–Minggu, 07.30–17.00 WITA',
    weekdayDescriptions: ['Selasa–Minggu: 07.30–17.00 WITA'],
    photoUrl: '/images/places/kolam-renang.jpg',
    photoUrls: ['/images/places/kolam-renang.jpg'],
    photoAttribution: {
      displayName: 'CEphoto, Uwe Aranas · CC BY-SA 3.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:KotaKinabalu_Sabah_Likas-Sports-Complex-Swimming-Pool-03.jpg',
    },
    photoAttributions: [
      {
        displayName: 'CEphoto, Uwe Aranas · CC BY-SA 3.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:KotaKinabalu_Sabah_Likas-Sports-Complex-Swimming-Pool-03.jpg',
      },
    ],
    facilityHighlights: ['Area parkir gratis', 'Toilet umum', 'Kantin / UMKM lokal'],
    cachedAt: '2026-12-09T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Desa Sungai Karias',
  },
  // ---- 11 SARANA & FASILITAS OLAHRAGA HSU ----
  {
    id: 'hsu-stadion-karias',
    name: 'Stadion Karias',
    address: 'Desa Sungai Karias, Kec. Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.4262951, lng: 115.2645867},
    category: 'olahraga',
    subCategory: 'Stadion & GOR',
    primaryTypeDisplayName: 'Stadion & Atletik · Disporapar HSU',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Di bawah pengelolaan Disporapar HSU; stadion utama Kabupaten Hulu Sungai Utara yang dilengkapi lapangan sepak bola rumput serta lintasan atletik standar.',
    openingHoursSummary: 'Senin–Minggu, 05.30–18.30 WITA',
    weekdayDescriptions: ['Senin–Minggu: 05.30–18.30 WITA'],
    photoUrl: '/images/places/stadion-bola.jpg',
    photoUrls: ['/images/places/stadion-bola.jpg', '/images/places/running-track.jpg'],
    photoAttribution: {
      displayName: 'Jie73 · CC BY-SA 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Lapangan_Bola_Kondangsari.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Jie73 · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Lapangan_Bola_Kondangsari.jpg',
      },
      {
        displayName: 'elfgoh. · CC BY-SA 2.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Running_track_of_Bedok_Stadium,_Singapore_-_20110501.jpg',
      },
    ],
    facilityHighlights: ['Disporapar HSU', 'Lapangan sepak bola rumput', 'Lintasan atletik standar', 'Tribun penonton'],
    cachedAt: '2026-12-01T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Desa Sungai Karias',
  },
  {
    id: 'hsu-kolam-renang-tirta-agung-olahraga',
    name: 'Kolam Renang Tirta Agung Suryanata',
    address: 'Kompleks Olahraga Karias, Desa Sungai Karias, Kec. Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.427272, lng: 115.2637817},
    category: 'olahraga',
    subCategory: 'Renang, Lintasan & Publik',
    primaryTypeDisplayName: 'Sarana Akuatik · Disporapar HSU',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Di bawah pengelolaan Disporapar HSU; sarana olahraga air dengan kolam lomba berstandar dan kolam renang khusus anak di Kompleks Karias.',
    openingHoursSummary: 'Selasa–Minggu, 07.30–17.00 WITA',
    weekdayDescriptions: ['Selasa–Minggu: 07.30–17.00 WITA'],
    photoUrl: '/images/places/kolam-renang.jpg',
    photoUrls: ['/images/places/kolam-renang.jpg'],
    photoAttribution: {
      displayName: 'CEphoto, Uwe Aranas · CC BY-SA 3.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:KotaKinabalu_Sabah_Likas-Sports-Complex-Swimming-Pool-03.jpg',
    },
    photoAttributions: [
      {
        displayName: 'CEphoto, Uwe Aranas · CC BY-SA 3.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:KotaKinabalu_Sabah_Likas-Sports-Complex-Swimming-Pool-03.jpg',
      },
    ],
    facilityHighlights: ['Disporapar HSU', 'Kolam lomba standar', 'Kolam anak', 'Toilet & ruang ganti'],
    cachedAt: '2026-12-01T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Desa Sungai Karias',
  },
  {
    id: 'hsu-gor-pangeran-suryanata',
    name: 'Gedung Olahraga (GOR) Pangeran Suryanata',
    address: 'Jl. H. Abd. Hamidan, Desa Sungai Karias, Kec. Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.4256661, lng: 115.2637086},
    category: 'olahraga',
    subCategory: 'Stadion & GOR',
    primaryTypeDisplayName: 'GOR Indoor · Disporapar HSU',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Di bawah pengelolaan Disporapar HSU; gelanggang olahraga indoor untuk cabang bulu tangkis, bola basket, bola voli, futsal, dan tenis meja.',
    openingHoursSummary: 'Senin–Minggu, 07.00–22.00 WITA',
    weekdayDescriptions: ['Senin–Minggu: 07.00–22.00 WITA'],
    photoUrl: '/images/places/gor-indoor.jpg',
    photoUrls: ['/images/places/gor-indoor.jpg', '/src/assets/images/event_turnamen_gor_1796264324854.jpg'],
    photoAttribution: {
      displayName: "The President's Office · CC BY 4.0 (Wikimedia Commons)",
      uri: 'https://commons.wikimedia.org/wiki/File:2025-08-20_AA._Thoddoo_indoor_badminton_court_construction_commencement_ceremony_(1).jpg',
    },
    photoAttributions: [
      {
        displayName: "The President's Office · CC BY 4.0 (Wikimedia Commons)",
        uri: 'https://commons.wikimedia.org/wiki/File:2025-08-20_AA._Thoddoo_indoor_badminton_court_construction_commencement_ceremony_(1).jpg',
      },
    ],
    facilityHighlights: ['Disporapar HSU', 'Bulu tangkis & basket', 'Voli, futsal & tenis meja', 'Penerangan malam'],
    cachedAt: '2026-12-01T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Desa Sungai Karias',
  },
  {
    id: 'hsu-lapangan-tembak-karias',
    name: 'Lapangan Tembak Kompleks Karias',
    address: 'Kompleks Olahraga Karias, Desa Sungai Karias, Kec. Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.4274063, lng: 115.2645029},
    category: 'olahraga',
    subCategory: 'Lapangan & Arena Khusus',
    primaryTypeDisplayName: 'Arena Menembak · Disporapar & Perbakin HSU',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Di bawah Disporapar HSU dan dikelola bersama Perbakin HSU sebagai fasilitas latihan dan kejuaraan cabang olahraga menembak.',
    openingHoursSummary: 'Sesuai jadwal latihan Perbakin HSU',
    weekdayDescriptions: ['Senin–Minggu: Sesuai jadwal pembinaan Perbakin HSU'],
    photoUrl: '/src/assets/images/event_turnamen_gor_1796264324854.jpg',
    photoUrls: ['/src/assets/images/event_turnamen_gor_1796264324854.jpg'],
    facilityHighlights: ['Disporapar & Perbakin HSU', 'Arena latihan menembak', 'Area parkir gratis'],
    cachedAt: '2026-12-01T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Desa Sungai Karias',
  },
  {
    id: 'hsu-lapangan-takraw-karias',
    name: 'Lapangan Takraw Karias',
    address: 'Kompleks Olahraga Karias, Jl. H. Abd. Hamidan, Desa Sungai Karias, Kec. Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.4254453, lng: 115.2637949},
    category: 'olahraga',
    subCategory: 'Lapangan & Arena Khusus',
    primaryTypeDisplayName: 'Lapangan Takraw · Disporapar HSU',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Di bawah pengelolaan Disporapar HSU; arena khusus sepak takraw di kawasan Kompleks Olahraga Karias Amuntai Tengah.',
    openingHoursSummary: 'Senin–Minggu, 06.00–21.00 WITA',
    weekdayDescriptions: ['Senin–Minggu: 06.00–21.00 WITA'],
    photoUrl: '/images/places/sepak-takraw.jpg',
    photoUrls: ['/images/places/sepak-takraw.jpg'],
    photoAttribution: {
      displayName: 'Robertpollai · CC BY 3.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Sepak_Takraw_Bangkok.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Robertpollai · CC BY 3.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Sepak_Takraw_Bangkok.jpg',
      },
    ],
    facilityHighlights: ['Disporapar HSU', 'Arena sepak takraw', 'Kompleks Olahraga Karias'],
    cachedAt: '2026-12-01T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Desa Sungai Karias',
  },
  {
    id: 'hsu-running-track-karias',
    name: 'Running Track Karias',
    address: 'Mengelilingi Kompleks Olahraga Karias, Desa Sungai Karias, Kec. Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.4256738, lng: 115.2641146},
    category: 'olahraga',
    subCategory: 'Renang, Lintasan & Publik',
    primaryTypeDisplayName: 'Lintasan Lari · Disporapar HSU',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Di bawah pengelolaan Disporapar HSU; lintasan lari dan jalur kebugaran masyarakat yang mengelilingi Kompleks Olahraga Karias.',
    openingHoursSummary: 'Senin–Minggu, 05.30–18.30 WITA',
    weekdayDescriptions: ['Senin–Minggu: 05.30–18.30 WITA'],
    photoUrl: '/images/places/running-track.jpg',
    photoUrls: ['/images/places/running-track.jpg', '/src/assets/images/event_lari_pagi_1796264323485.jpg'],
    photoAttribution: {
      displayName: 'elfgoh. · CC BY-SA 2.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Running_track_of_Bedok_Stadium,_Singapore_-_20110501.jpg',
    },
    photoAttributions: [
      {
        displayName: 'elfgoh. · CC BY-SA 2.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Running_track_of_Bedok_Stadium,_Singapore_-_20110501.jpg',
      },
    ],
    facilityHighlights: ['Disporapar HSU', 'Lintasan lari / jogging', 'Area parkir gratis'],
    cachedAt: '2026-12-01T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Desa Sungai Karias',
  },
  {
    id: 'hsu-lapangan-pahlawan',
    name: 'Lapangan Pahlawan Amuntai',
    address: 'Kel. Murung Sari, Pusat Kota Amuntai, Kec. Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.4178363, lng: 115.2540302},
    category: 'olahraga',
    subCategory: 'Lapangan & Arena Khusus',
    primaryTypeDisplayName: 'Lapangan Serbaguna · Disporapar HSU',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Di bawah pengelolaan Disporapar HSU; lapangan serbaguna di pusat kota Amuntai dilengkapi alat olahraga luar ruang untuk aktivitas kebugaran warga.',
    openingHoursSummary: 'Buka 24 Jam',
    weekdayDescriptions: ['Setiap Hari: Buka 24 Jam'],
    photoUrl: '/src/assets/images/event_lari_pagi_1796264323485.jpg',
    photoUrls: ['/src/assets/images/event_lari_pagi_1796264323485.jpg', '/images/places/taman-junjung-buih.jpg'],
    photoAttribution: {
      displayName: 'Dokumentasi Jelajah HSU & Ezagren (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Taman_Putri_Junjung_Buih_Amuntai.jpg',
    },
    facilityHighlights: ['Disporapar HSU', 'Alat olahraga luar ruang', 'Lintasan lari / jogging', 'Penerangan malam'],
    cachedAt: '2026-12-01T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Kel. Murung Sari',
  },
  {
    id: 'hsu-lapangan-tenis-amuntai',
    name: 'Lapangan Tenis Amuntai',
    address: 'Dekat Kompleks Perkantoran Daerah Amuntai, Kel. Murung Sari, Kec. Amuntai Tengah, Kab. Hulu Sungai Utara',
    location: {lat: -2.418309, lng: 115.2536282},
    category: 'olahraga',
    subCategory: 'Lapangan & Arena Khusus',
    primaryTypeDisplayName: 'Lapangan Hard Court · Disporapar HSU',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Di bawah pengelolaan Disporapar HSU; fasilitas lapangan tenis permukaan keras (hard court) di dekat Kompleks Perkantoran Daerah Amuntai.',
    openingHoursSummary: 'Senin–Minggu, 06.00–21.00 WITA',
    weekdayDescriptions: ['Senin–Minggu: 06.00–21.00 WITA'],
    photoUrl: '/images/places/lapangan-tenis.jpg',
    photoUrls: ['/images/places/lapangan-tenis.jpg'],
    photoAttribution: {
      displayName: 'Sebastian Ballard · CC BY-SA 2.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Hard_Tennis_Courts_-_geograph.org.uk_-_843774.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Sebastian Ballard · CC BY-SA 2.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Hard_Tennis_Courts_-_geograph.org.uk_-_843774.jpg',
      },
    ],
    facilityHighlights: ['Disporapar HSU', 'Lapangan hard court', 'Penerangan malam'],
    cachedAt: '2026-12-01T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-tengah',
    kecamatanName: 'Amuntai Tengah',
    villageLabel: 'Kel. Murung Sari',
  },
  {
    id: 'hsu-lapangan-gembira-alabio',
    name: 'Lapangan Gembira Alabio',
    address: 'Desa Sungai Pandan Tengah, Kec. Sungai Pandan, Kab. Hulu Sungai Utara',
    location: {lat: -2.4666869, lng: 115.212125},
    category: 'olahraga',
    subCategory: 'Stadion & GOR',
    primaryTypeDisplayName: 'Venue Porprov 2029 · Disporapar HSU',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Di bawah pengelolaan Disporapar HSU; lapangan olahraga Kecamatan Sungai Pandan yang tengah dalam pembenahan sebagai calon venue Porprov 2029.',
    openingHoursSummary: 'Senin–Minggu, 06.00–18.00 WITA',
    weekdayDescriptions: ['Senin–Minggu: 06.00–18.00 WITA'],
    photoUrl: '/images/places/stadion-bola.jpg',
    photoUrls: ['/images/places/stadion-bola.jpg'],
    photoAttribution: {
      displayName: 'Jie73 · CC BY-SA 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Lapangan_Bola_Kondangsari.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Jie73 · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Lapangan_Bola_Kondangsari.jpg',
      },
    ],
    facilityHighlights: ['Disporapar HSU', 'Calon venue Porprov 2029', 'Dalam tahap pembenahan'],
    cachedAt: '2026-12-01T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'sungai-pandan',
    kecamatanName: 'Sungai Pandan',
    villageLabel: 'Desa Sungai Pandan Tengah',
  },
  {
    id: 'hsu-lapangan-haur-gading',
    name: 'Lapangan Sepak Bola Haur Gading',
    address: 'Desa Palimbangan Sari, Kec. Haur Gading, Kab. Hulu Sungai Utara',
    location: {lat: -2.3908372, lng: 115.2427981},
    category: 'olahraga',
    subCategory: 'Stadion & GOR',
    primaryTypeDisplayName: 'Venue Porprov 2029 · Disporapar HSU',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Di bawah pengelolaan Disporapar HSU; lapangan sepak bola di Kecamatan Haur Gading dalam tahap pembangunan sebagai calon venue Porprov 2029.',
    openingHoursSummary: 'Senin–Minggu, 06.00–18.00 WITA',
    weekdayDescriptions: ['Senin–Minggu: 06.00–18.00 WITA'],
    photoUrl: '/images/places/stadion-bola.jpg',
    photoUrls: ['/images/places/stadion-bola.jpg'],
    photoAttribution: {
      displayName: 'Jie73 · CC BY-SA 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Lapangan_Bola_Kondangsari.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Jie73 · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Lapangan_Bola_Kondangsari.jpg',
      },
    ],
    facilityHighlights: ['Disporapar HSU', 'Calon venue Porprov 2029', 'Tahap pembangunan'],
    cachedAt: '2026-12-01T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'haur-gading',
    kecamatanName: 'Haur Gading',
    villageLabel: 'Desa Palimbangan Sari',
  },
  {
    id: 'hsu-golf-tabur',
    name: 'Lapangan Golf Air Tawar (Golf Tabur)',
    address: 'Desa Tayur (Tabur), Kec. Amuntai Utara, Kab. Hulu Sungai Utara',
    location: {lat: -2.3434106, lng: 115.3049747},
    category: 'olahraga',
    subCategory: 'Renang, Lintasan & Publik',
    primaryTypeDisplayName: 'Ruang Publik & Wisata Terbuka',
    businessStatus: 'OPERATIONAL',
    editorialSummary:
      'Kawasan ruang publik dan rekreasi terbuka di Desa Tayur (bukan fasilitas golf formal) yang berdekatan dengan destinasi alam Danau Biru Tabur.',
    openingHoursSummary: 'Senin–Minggu, 07.00–18.00 WITA',
    weekdayDescriptions: ['Senin–Minggu: 07.00–18.00 WITA'],
    photoUrl: '/images/places/danau-kalimantan.jpg',
    photoUrls: ['/images/places/danau-kalimantan.jpg', '/images/places/hutan-kota.jpg'],
    photoAttribution: {
      displayName: 'Ilham Mufti Laksono · CC BY-SA 4.0 (Wikimedia Commons)',
      uri: 'https://commons.wikimedia.org/wiki/File:Danau_Malawen.jpg',
    },
    photoAttributions: [
      {
        displayName: 'Ilham Mufti Laksono · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Danau_Malawen.jpg',
      },
      {
        displayName: 'Aswandi12345 · CC BY-SA 4.0 (Wikimedia Commons)',
        uri: 'https://commons.wikimedia.org/wiki/File:Taman_hutan_lindung.jpg',
      },
    ],
    facilityHighlights: ['Ruang publik / wisata', 'Dekat Danau Biru Tabur', 'Area parkir terbuka'],
    cachedAt: '2026-12-01T08:00:00.000Z',
    isAdminManaged: true,
    kecamatanId: 'amuntai-utara',
    kecamatanName: 'Amuntai Utara',
    villageLabel: 'Desa Tayur',
  },
];

function ensureDataFiles(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
  if (!fs.existsSync(MEDIA_DIR)) {
    fs.mkdirSync(MEDIA_DIR, {recursive: true});
  }
  if (!fs.existsSync(REVIEWS_FILE)) {
    fs.writeFileSync(REVIEWS_FILE, JSON.stringify([], null, 2), 'utf8');
  }
  if (!fs.existsSync(EVENTS_FILE)) {
    fs.writeFileSync(EVENTS_FILE, JSON.stringify(INITIAL_EVENTS, null, 2), 'utf8');
  }
  if (!fs.existsSync(PLACES_FILE)) {
    fs.writeFileSync(PLACES_FILE, JSON.stringify(INITIAL_PLACES, null, 2), 'utf8');
  } else {
    try {
      const existing = JSON.parse(fs.readFileSync(PLACES_FILE, 'utf8')) as StoredPlaceRecord[];
      if (Array.isArray(existing)) {
        const seededExisting = existing.filter((item) => !item.id.startsWith('adm-'));
        const hasFullSeed =
          seededExisting.length === INITIAL_PLACES.length &&
          INITIAL_PLACES.every((seed) =>
            existing.some(
              (item) =>
                item.id === seed.id &&
                item.photoUrl === seed.photoUrl &&
                item.subCategory === seed.subCategory
            )
          );
        if (!hasFullSeed) {
          const customUserPlaces = existing.filter((item) => item.id.startsWith('adm-'));
          const merged = [...customUserPlaces, ...INITIAL_PLACES];
          fs.writeFileSync(PLACES_FILE, JSON.stringify(merged, null, 2), 'utf8');
        }
      }
    } catch {
      fs.writeFileSync(PLACES_FILE, JSON.stringify(INITIAL_PLACES, null, 2), 'utf8');
    }
  }
}

function readJson<T>(filePath: string, fallback: T): T {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(filePath: string, data: T): void {
  ensureDataFiles();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .trim();
}

function validateSafeExternalUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined;
    return parsed.toString().slice(0, 300);
  } catch {
    return undefined;
  }
}

function validateInstagramImportUrl(raw: unknown):
  | {ok: true; url: URL; isPost: boolean; shortcode?: string; username?: string}
  | {ok: false; error: string} {
  if (typeof raw !== 'string' || !raw.trim()) {
    return {ok: false, error: 'Masukkan tautan Instagram @pariwisatahsu atau postingan spesifiknya.'};
  }
  let normalizedInput = raw.trim();
  if (/^(?:www\.)?instagram\.com\//i.test(normalizedInput)) {
    normalizedInput = `https://${normalizedInput}`;
  }
  let parsed: URL;
  try {
    parsed = new URL(normalizedInput);
  } catch {
    return {ok: false, error: 'Format tautan tidak valid. Gunakan tautan lengkap https://www.instagram.com/...'};
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {ok: false, error: 'Tautan harus menggunakan protokol https://'};
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== 'www.instagram.com' && host !== 'instagram.com') {
    return {ok: false, error: 'Hanya tautan resmi instagram.com yang diizinkan.'};
  }
  parsed.protocol = 'https:';
  parsed.hostname = 'www.instagram.com';
  parsed.port = '';
  parsed.username = '';
  parsed.password = '';

  const pathname = (parsed.pathname.replace(/\/+$/, '') || '/').replace(/\/reels\//i, '/reel/');
  const postMatch = pathname.match(/^\/(?:([A-Za-z0-9_.]+)\/)?(p|reel|tv)\/([A-Za-z0-9_-]+)$/i);
  if (postMatch) {
    return {
      ok: true,
      url: new URL(`https://www.instagram.com${pathname}/`),
      isPost: true,
      username: postMatch[1],
      shortcode: postMatch[3],
    };
  }
  const profileMatch = pathname.match(/^\/([A-Za-z0-9_.]+)$/i);
  if (profileMatch && !/^(explore|accounts|about|developer|legal|privacy|terms|stories|direct)$/i.test(profileMatch[1])) {
    return {
      ok: true,
      url: new URL(`https://www.instagram.com/${profileMatch[1]}/`),
      isPost: false,
      username: profileMatch[1],
    };
  }
  return {
    ok: false,
    error:
      'Gunakan tautan profil https://www.instagram.com/pariwisatahsu/ atau tautan postingan/reel Instagram (/p/... atau /reel/...).',
  };
}

function extractMetaTag(html: string, attrName: string, attrValue: string): string {
  const escapedVal = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patternA = new RegExp(
    `<meta[^>]+${attrName}=["']${escapedVal}["'][^>]+content=["']([^"']*)["'][^>]*>`,
    'i'
  );
  const patternB = new RegExp(
    `<meta[^>]+content=["']([^"']*)["'][^>]+${attrName}=["']${escapedVal}["'][^>]*>`,
    'i'
  );
  const match = html.match(patternA) ?? html.match(patternB);
  return match?.[1] ? decodeHtmlEntities(match[1]) : '';
}

async function safeInstagramFetch(
  targetUrl: string,
  userAgent: string,
  timeoutMs = 5500
): Promise<{ok: boolean; status: number; html: string; finalUrl: string} | null> {
  try {
    let currentUrl = targetUrl;
    for (let hop = 0; hop <= 3; hop++) {
      let parsed: URL;
      try {
        parsed = new URL(currentUrl);
      } catch {
        return null;
      }
      const host = parsed.hostname.toLowerCase();
      if (parsed.protocol !== 'https:' || (host !== 'www.instagram.com' && host !== 'instagram.com')) {
        return null;
      }

      const resp = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          'User-Agent': userAgent,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8',
        },
      });

      if (resp.status >= 300 && resp.status < 400) {
        const loc = resp.headers.get('location');
        if (!loc) return null;
        try {
          const nextUrl = new URL(loc, parsed);
          if (/\/accounts\/login/i.test(nextUrl.pathname)) {
            return {ok: false, status: resp.status, html: '', finalUrl: nextUrl.toString()};
          }
          currentUrl = nextUrl.toString();
          continue;
        } catch {
          return null;
        }
      }

      if (!resp.ok) {
        return {ok: false, status: resp.status, html: '', finalUrl: currentUrl};
      }

      const html = (await resp.text()).slice(0, 768 * 1024);
      return {ok: true, status: resp.status, html, finalUrl: currentUrl};
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchInstagramWithFallbackUAs(
  targetUrl: string,
  userAgents: string[]
): Promise<{ok: boolean; status: number; html: string; finalUrl: string} | null> {
  let lastRes: {ok: boolean; status: number; html: string; finalUrl: string} | null = null;
  const timeoutMs = IS_SERVERLESS ? 2800 : 4500;
  for (const ua of userAgents) {
    const res = await safeInstagramFetch(targetUrl, ua, timeoutMs);
    if (res?.ok && res.html) {
      return res;
    }
    if (res) lastRes = res;
  }
  return lastRes;
}

function parseInstagramMonthDate(text: string): string | undefined {
  const m = text.match(/\bon\s+([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})/i);
  if (!m) return undefined;
  const months: Record<string, string> = {
    january: '01',
    february: '02',
    march: '03',
    april: '04',
    may: '05',
    june: '06',
    july: '07',
    august: '08',
    september: '09',
    october: '10',
    november: '11',
    december: '12',
  };
  const mm = months[m[1].toLowerCase()];
  if (!mm) return undefined;
  const dd = m[2].padStart(2, '0');
  return `${m[3]}-${mm}-${dd}`;
}

function extractEmbedCaption(html: string): {caption: string; username?: string} {
  const capMatch = html.match(
    /<div[^>]+class=["'][^"']*Caption["'][^>]*>([\s\S]*?)(?:<div[^>]+class=["'][^"']*CaptionComments["']|<\/div>)/i
  );
  if (!capMatch?.[1]) return {caption: ''};
  let rawBlock = capMatch[1];
  const userMatch = rawBlock.match(/<a[^>]+class=["'][^"']*CaptionUsername["'][^>]*>([^<]+)<\/a>/i);
  const username = userMatch?.[1] ? decodeHtmlEntities(userMatch[1]) : undefined;
  rawBlock = rawBlock.replace(/<a[^>]+class=["'][^"']*CaptionUsername["'][^>]*>[\s\S]*?<\/a>/i, '');
  rawBlock = rawBlock.replace(/<br\s*\/?>/gi, '\n');
  rawBlock = rawBlock.replace(/<[^>]+>/g, '');
  const caption = decodeHtmlEntities(rawBlock).replace(/^\s*\n+/, '').trim();
  return {caption, username};
}

function extractEmbedImage(html: string): string {
  const imgTag = html.match(/<img[^>]*EmbeddedMediaImage[^>]*>/i)?.[0];
  if (!imgTag) return '';
  const srcMatch = imgTag.match(/\bsrc=["']([^"']+)["']/i);
  return srcMatch?.[1] ? decodeHtmlEntities(srcMatch[1]) : '';
}

function parseProfileContextJson(html: string): {
  username: string;
  fullName: string;
  posts: Array<{
    shortcode: string;
    postUrl: string;
    rawImageUrl: string;
    caption: string;
    eventDate: string;
    isVideo: boolean;
  }>;
} | null {
  const m = html.match(/"contextJSON":"((?:[^"\\]|\\.)*)"/);
  if (!m?.[1]) return null;
  try {
    const innerStr = JSON.parse(`"${m[1]}"`) as string;
    const parsed = JSON.parse(innerStr) as {
      context?: {
        username?: string;
        full_name?: string;
        graphql_media?: Array<{
          shortcode_media?: {
            shortcode?: string;
            is_video?: boolean;
            taken_at_timestamp?: number;
            display_url?: string;
            thumbnail_src?: string;
            display_resources?: Array<{src?: string; config_width?: number}>;
            edge_media_to_caption?: {edges?: Array<{node?: {text?: string}}>};
          };
        }>;
      };
    };
    const ctx = parsed?.context;
    if (!ctx) return null;
    const username = ctx.username ?? 'pariwisatahsu';
    const fullName = ctx.full_name ?? 'Bidang Pariwisata Kab. HSU';
    const posts = (ctx.graphql_media ?? [])
      .map((item) => item?.shortcode_media)
      .filter((node): node is NonNullable<typeof node> => Boolean(node?.shortcode))
      .slice(0, 6)
      .map((node) => {
        const sc = node.shortcode!;
        const resources = node.display_resources ?? [];
        const preferredImg =
          resources.find((r) => (r.config_width ?? 0) >= 640 && (r.config_width ?? 0) <= 1080)?.src ??
          node.display_url ??
          node.thumbnail_src ??
          '';
        const caption = node.edge_media_to_caption?.edges?.[0]?.node?.text?.trim() ?? '';
        const ts = typeof node.taken_at_timestamp === 'number' ? node.taken_at_timestamp : 0;
        const eventDate =
          ts > 0 ? new Date(ts * 1000).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
        return {
          shortcode: sc,
          postUrl: `https://www.instagram.com/${username}/p/${sc}/`,
          rawImageUrl: preferredImg,
          caption,
          eventDate,
          isVideo: Boolean(node.is_video),
        };
      });
    return {username, fullName, posts};
  } catch {
    return null;
  }
}

function inferEventCategory(text: string): 'Wisata' | 'Olahraga Publik' | 'Komunitas' {
  const lower = text.toLowerCase();
  if (/(olahraga|lari|senam|stadion|gor|turnamen|basket|badminton|sepak\s*bola|bike|gowes|sepeda|kebugaran|popda|atlet)/.test(lower)) {
    return 'Olahraga Publik';
  }
  if (/(wisata|festival|candi|budaya|pantai|rawa|danau|kerbau|expo|siring|kuliner|pariwisata)/.test(lower)) {
    return 'Wisata';
  }
  return 'Komunitas';
}

function detectImageExtFromBuffer(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function isAllowedInstagramMediaHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === 'cdninstagram.com' ||
    host.endsWith('.cdninstagram.com') ||
    host === 'fbcdn.net' ||
    host.endsWith('.fbcdn.net')
  );
}

async function downloadAndCacheInstagramImage(rawImgUrl: string): Promise<string | undefined> {
  if (!rawImgUrl) return undefined;
  let parsed: URL;
  try {
    parsed = new URL(rawImgUrl);
  } catch {
    return undefined;
  }
  if (parsed.protocol !== 'https:' || !isAllowedInstagramMediaHost(parsed.hostname)) {
    return undefined;
  }
  if (/static\.cdninstagram\.com\/rsrc\.php/i.test(parsed.toString())) {
    return undefined;
  }

  try {
    const resp = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(6500),
      headers: {
        'User-Agent': 'curl/8.5.0',
      },
    });
    if (!resp.ok) return undefined;
    const contentType = (resp.headers.get('content-type') ?? '').toLowerCase();
    if (!contentType.startsWith('image/')) return undefined;

    const arrBuf = await resp.arrayBuffer();
    if (arrBuf.byteLength > 8 * 1024 * 1024) return undefined;
    const buf = Buffer.from(arrBuf);
    const ext = detectImageExtFromBuffer(buf);
    if (!ext) return undefined;

    if (IS_SERVERLESS && buf.byteLength <= 1500 * 1024) {
      const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
      return `data:${mime};base64,${buf.toString('base64')}`;
    }

    ensureDataFiles();
    const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
    const filename = `${hash}.${ext}`;
    const destPath = path.resolve(MEDIA_DIR, filename);
    if (!destPath.startsWith(MEDIA_DIR + path.sep)) return undefined;
    fs.writeFileSync(destPath, buf);
    return `/api/media/${filename}`;
  } catch {
    return undefined;
  }
}

function validateSafeLocalEventImage(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const trimmed = raw.trim();
  if (/^\/api\/media\/[a-f0-9]{16}\.(jpg|png|webp)$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^\/src\/assets\/images\/[A-Za-z0-9_.-]+\.(jpg|png|webp)$/i.test(trimmed)) {
    return trimmed;
  }
  const dataMatch = trimmed.match(/^data:image\/(?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]{16,})$/i);
  if (dataMatch?.[1] && trimmed.length <= 2_500_000) {
    const buf = Buffer.from(dataMatch[1], 'base64');
    const ext = detectImageExtFromBuffer(buf);
    if (ext) {
      const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
      return `data:${mime};base64,${buf.toString('base64')}`;
    }
  }
  return undefined;
}

function sanitizeSafePlaceUrl(raw: unknown, maxLen = 400): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, maxLen);
    }
    return '';
  } catch {
    return '';
  }
}

function sanitizePlacePhotoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    /^(\/api\/media\/|\/images\/places\/|\/src\/assets\/images\/)[A-Za-z0-9_.-]+\.(jpg|jpeg|png|webp)$/i.test(
      trimmed
    )
  ) {
    return trimmed.slice(0, 800);
  }
  const validatedDataImg = validateSafeLocalEventImage(trimmed);
  if (validatedDataImg?.startsWith('data:image/')) {
    return validatedDataImg;
  }
  return sanitizeSafePlaceUrl(trimmed, 800);
}

function sanitizePlaceIdParam(rawId: string): string {
  const cleaned = rawId.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `adm-${Date.now()}`;
}

function buildPlaceRecordFromInput(
  id: string,
  body: Record<string, unknown>
): {ok: true; place: StoredPlaceRecord} | {ok: false; error: string} {
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 140) : '';
  const address = typeof body.address === 'string' ? body.address.trim().slice(0, 240) : '';
  const category = body.category === 'olahraga' ? 'olahraga' : 'wisata';
  const subCategory = typeof body.subCategory === 'string' ? body.subCategory.trim().slice(0, 80) : '';
  const kecamatanId =
    typeof body.kecamatanId === 'string'
      ? body.kecamatanId.trim().toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60)
      : '';
  const kecamatanName =
    typeof body.kecamatanName === 'string' ? body.kecamatanName.trim().slice(0, 80) : '';
  const villageLabel =
    typeof body.villageLabel === 'string' ? body.villageLabel.trim().slice(0, 100) : '';
  const lat = Number(body.lat);
  const lng = Number(body.lng);

  if (name.length < 2 || address.length < 3 || !subCategory || !kecamatanId || !kecamatanName) {
    return {ok: false, error: 'Nama lokasi, kategori, kecamatan, dan alamat lengkap wajib diisi.'};
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return {ok: false, error: 'Koordinat Latitude dan Longitude tidak valid.'};
  }

  const validStatuses = ['OPERATIONAL', 'CLOSED_TEMPORARILY', 'CLOSED_PERMANENTLY'] as const;
  const businessStatus = validStatuses.includes(body.businessStatus as StoredPlaceRecord['businessStatus'])
    ? (body.businessStatus as StoredPlaceRecord['businessStatus'])
    : 'OPERATIONAL';

  const editorialSummary =
    typeof body.editorialSummary === 'string' ? body.editorialSummary.trim().slice(0, 800) : '';
  const openingHoursSummary =
    typeof body.openingHoursSummary === 'string' ? body.openingHoursSummary.trim().slice(0, 300) : '';
  const nationalPhoneNumber =
    typeof body.nationalPhoneNumber === 'string' ? body.nationalPhoneNumber.trim().slice(0, 30) : '';
  const websiteUri = sanitizeSafePlaceUrl(body.websiteUri, 400);
  const photoUrl = sanitizePlacePhotoUrl(body.photoUrl);
  const facilityHighlights = Array.isArray(body.facilityHighlights)
    ? body.facilityHighlights
        .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
        .map((f) => f.trim().slice(0, 60))
        .slice(0, 8)
    : [];

  return {
    ok: true,
    place: {
      id,
      name,
      address,
      location: {lat, lng},
      category,
      subCategory,
      primaryTypeDisplayName: `${subCategory} · Terdaftar Admin`,
      businessStatus,
      editorialSummary: editorialSummary || undefined,
      openingHoursSummary: openingHoursSummary || undefined,
      weekdayDescriptions: openingHoursSummary ? [openingHoursSummary] : undefined,
      nationalPhoneNumber: nationalPhoneNumber || undefined,
      websiteUri: websiteUri || undefined,
      photoUrl: photoUrl || undefined,
      photoUrls: photoUrl ? [photoUrl] : undefined,
      facilityHighlights: facilityHighlights.length > 0 ? facilityHighlights : undefined,
      cachedAt: new Date().toISOString(),
      isAdminManaged: true,
      kecamatanId,
      kecamatanName,
      villageLabel: villageLabel || undefined,
    },
  };
}

interface OsmDiscoveryCacheEntry {
  expiresAt: number;
  places: StoredPlaceRecord[];
  resolvedCenter: {lat: number; lng: number} | null;
}

const osmDiscoveryCache = new Map<string, OsmDiscoveryCacheEntry>();

function inferSubCategoryFromOsmTags(
  mode: 'wisata' | 'olahraga',
  tags: Record<string, string>
): string {
  const tourism = tags.tourism ?? '';
  const historic = tags.historic ?? '';
  const leisure = tags.leisure ?? '';
  const sport = tags.sport ?? '';
  if (mode === 'wisata') {
    if (historic || tourism === 'museum' || tourism === 'gallery') return 'Budaya & Sejarah';
    if (leisure === 'park' || tags.natural || tourism === 'viewpoint' || tourism === 'camp_site') {
      return 'Alam & Taman';
    }
    if (tourism === 'theme_park' || tourism === 'zoo' || tourism === 'aquarium') {
      return 'Rekreasi Keluarga';
    }
    return 'Semua Wisata';
  }
  if (leisure === 'fitness_centre' || sport === 'fitness') return 'Pusat Kebugaran';
  if (leisure === 'swimming_pool' || leisure === 'track' || leisure === 'park') {
    return 'Lintasan & Taman';
  }
  return 'Lapangan & GOR';
}

function buildOsmAddress(tags: Record<string, string>, hubName: string): string {
  const parts = [
    tags['addr:street'],
    tags['addr:village'] || tags['addr:suburb'],
    tags['addr:district'] ? `Kec. ${tags['addr:district']}` : hubName ? `Kec. ${hubName}` : '',
    'Kab. Hulu Sungai Utara',
  ].filter((x): x is string => Boolean(x && x.trim()));
  return parts.length > 0 ? parts.join(', ') : `Kec. ${hubName}, Kab. Hulu Sungai Utara`;
}

function haversineMetersServer(a: {lat: number; lng: number}, b: {lat: number; lng: number}): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * 6371000 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function formatOsrmStepInstruction(step: {
  name?: string;
  maneuver?: {type?: string; modifier?: string};
}): string {
  const mType = step.maneuver?.type ?? '';
  const mod = step.maneuver?.modifier ?? '';
  const roadName = step.name && step.name.trim() ? ` ke ${step.name.trim()}` : '';

  if (mType === 'arrive') return 'Tiba di lokasi tujuan';
  if (mType === 'depart') return `Mulai perjalanan${roadName}`;
  if (mType === 'roundabout' || mType === 'rotary') return `Masuk bundaran lalu keluar${roadName}`;

  switch (mod) {
    case 'left':
    case 'sharp left':
      return `Belok kiri${roadName}`;
    case 'slight left':
      return `Ambil kiri sedikit${roadName}`;
    case 'right':
    case 'sharp right':
      return `Belok kanan${roadName}`;
    case 'slight right':
      return `Ambil kanan sedikit${roadName}`;
    case 'uturn':
      return `Putar balik${roadName}`;
    default:
      return `Lanjutkan lurus${roadName}`;
  }
}

export function createApiApp(): express.Express {
  ensureDataFiles();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '6mb'}));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ok: true, timestamp: new Date().toISOString(), serverless: IS_SERVERLESS});
  });

  app.get('/api/places', (req: Request, res: Response) => {
    const category =
      req.query.category === 'wisata' || req.query.category === 'olahraga'
        ? req.query.category
        : undefined;
    const all = readJson<StoredPlaceRecord[]>(PLACES_FILE, INITIAL_PLACES);
    const filtered = category ? all.filter((p) => p.category === category) : all;
    filtered.sort((a, b) => b.cachedAt.localeCompare(a.cachedAt));
    res.json({places: filtered});
  });

  app.post('/api/places', (req: Request, res: Response) => {
    const id = `adm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const parsed = buildPlaceRecordFromInput(id, (req.body ?? {}) as Record<string, unknown>);
    if (!parsed.ok) {
      res.status(400).json({error: parsed.error});
      return;
    }
    const existing = readJson<StoredPlaceRecord[]>(PLACES_FILE, INITIAL_PLACES);
    existing.unshift(parsed.place);
    writeJson(PLACES_FILE, existing);
    res.status(201).json({place: parsed.place});
  });

  app.put('/api/places/:id', (req: Request, res: Response) => {
    const rawId = typeof req.params.id === 'string' ? req.params.id : '';
    const safeId = sanitizePlaceIdParam(rawId);
    const parsed = buildPlaceRecordFromInput(safeId, (req.body ?? {}) as Record<string, unknown>);
    if (!parsed.ok) {
      res.status(400).json({error: parsed.error});
      return;
    }
    const existing = readJson<StoredPlaceRecord[]>(PLACES_FILE, INITIAL_PLACES);
    const idx = existing.findIndex((p) => p.id === safeId);
    if (idx >= 0) {
      existing[idx] = parsed.place;
    } else {
      existing.unshift(parsed.place);
    }
    writeJson(PLACES_FILE, existing);
    res.json({place: parsed.place});
  });

  app.delete('/api/places/:id', (req: Request, res: Response) => {
    const rawId = typeof req.params.id === 'string' ? req.params.id : '';
    const safeId = sanitizePlaceIdParam(rawId);
    const existing = readJson<StoredPlaceRecord[]>(PLACES_FILE, INITIAL_PLACES);
    const next = existing.filter((p) => p.id !== safeId);
    if (next.length === existing.length) {
      res.status(404).json({error: 'Lokasi tidak ditemukan.'});
      return;
    }
    writeJson(PLACES_FILE, next);
    res.json({deleted: true, id: safeId});
  });

  app.get('/api/places/discover', async (req: Request, res: Response) => {
    const mode = req.query.mode === 'olahraga' ? 'olahraga' : 'wisata';
    const latNum = Number(req.query.lat ?? -2.4177);
    const lngNum = Number(req.query.lng ?? 115.2494);
    const hubId = typeof req.query.hubId === 'string' ? req.query.hubId.trim().slice(0, 60) : 'amuntai-tengah';
    const hubName = typeof req.query.hubName === 'string' ? req.query.hubName.trim().slice(0, 60) : 'Amuntai Tengah';
    const villageName = typeof req.query.villageName === 'string' ? req.query.villageName.trim().slice(0, 80) : '';
    const qText = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';

    const safeLat = Number.isFinite(latNum) && latNum >= -90 && latNum <= 90 ? latNum : -2.4177;
    const safeLng = Number.isFinite(lngNum) && lngNum >= -180 && lngNum <= 180 ? lngNum : 115.2494;
    const cacheKey = `${mode}:${hubId}:${villageName.toLowerCase()}:${qText.toLowerCase()}:${safeLat.toFixed(2)},${safeLng.toFixed(2)}`;
    const now = Date.now();
    const cached = osmDiscoveryCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      res.json({places: cached.places, resolvedCenter: cached.resolvedCenter});
      return;
    }

    let searchLat = safeLat;
    let searchLng = safeLng;
    let resolvedCenter: {lat: number; lng: number} | null = null;

    try {
      if (villageName || qText) {
        const nomQuery = qText
          ? `${qText}, ${villageName ? `${villageName}, ` : ''}${hubName}, Hulu Sungai Utara, Kalimantan Selatan`
          : `${villageName}, ${hubName}, Hulu Sungai Utara, Kalimantan Selatan`;
        const nomUrl = new URL('https://nominatim.openstreetmap.org/search');
        nomUrl.searchParams.set('q', nomQuery);
        nomUrl.searchParams.set('format', 'jsonv2');
        nomUrl.searchParams.set('limit', '3');
        nomUrl.searchParams.set('countrycodes', 'id');

        const nomRes = await fetch(nomUrl.toString(), {
          signal: AbortSignal.timeout(4500),
          headers: {'User-Agent': 'JelajahHSU/1.0 (OpenStreetMap Community App)'},
        });
        if (nomRes.ok) {
          const nomItems = (await nomRes.json()) as Array<{lat?: string; lon?: string}>;
          const first = nomItems[0];
          const fLat = Number(first?.lat);
          const fLng = Number(first?.lon);
          if (Number.isFinite(fLat) && Number.isFinite(fLng)) {
            searchLat = fLat;
            searchLng = fLng;
            resolvedCenter = {lat: fLat, lng: fLng};
          }
        }
      }

      const radius = mode === 'olahraga' ? 10000 : 16000;
      const overpassQuery =
        mode === 'wisata'
          ? `[out:json][timeout:6];(node["tourism"](around:${radius},${searchLat},${searchLng});way["tourism"](around:${radius},${searchLat},${searchLng});node["historic"](around:${radius},${searchLat},${searchLng});node["leisure"="park"](around:${radius},${searchLat},${searchLng});way["leisure"="park"](around:${radius},${searchLat},${searchLng}););out center 18;`
          : `[out:json][timeout:6];(node["leisure"~"sports_centre|stadium|pitch|fitness_centre|swimming_pool|track"](around:${radius},${searchLat},${searchLng});way["leisure"~"sports_centre|stadium|pitch|fitness_centre|swimming_pool|track"](around:${radius},${searchLat},${searchLng});node["sport"](around:${radius},${searchLat},${searchLng}););out center 18;`;

      const ovRes = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        signal: AbortSignal.timeout(6000),
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': 'JelajahHSU/1.0',
        },
        body: `data=${encodeURIComponent(overpassQuery)}`,
      });

      const discovered: StoredPlaceRecord[] = [];
      if (ovRes.ok) {
        const ovData = (await ovRes.json()) as {
          elements?: Array<{
            type: string;
            id: number;
            lat?: number;
            lon?: number;
            center?: {lat: number; lon: number};
            tags?: Record<string, string>;
          }>;
        };
        for (const el of ovData.elements ?? []) {
          const tags = el.tags ?? {};
          const pName = (tags.name || tags['name:id'] || '').trim();
          const ptLat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
          const ptLng = typeof el.lon === 'number' ? el.lon : el.center?.lon;
          if (!pName || typeof ptLat !== 'number' || typeof ptLng !== 'number') continue;
          const subCat = inferSubCategoryFromOsmTags(mode, tags);
          discovered.push({
            id: `osm-${el.type}-${el.id}`,
            name: pName.slice(0, 140),
            address: buildOsmAddress(tags, hubName),
            location: {lat: ptLat, lng: ptLng},
            category: mode,
            subCategory: subCat,
            primaryTypeDisplayName: `${subCat} · Terbuka`,
            businessStatus: 'OPERATIONAL',
            openingHoursSummary: tags.opening_hours || undefined,
            weekdayDescriptions: tags.opening_hours ? [tags.opening_hours] : undefined,
            nationalPhoneNumber: tags.phone || tags['contact:phone'] || undefined,
            websiteUri: sanitizeSafePlaceUrl(tags.website || tags['contact:website']) || undefined,
            cachedAt: new Date().toISOString(),
            isAdminManaged: false,
            kecamatanId: hubId,
            kecamatanName: hubName,
          });
        }
      }

      if (osmDiscoveryCache.size >= 80) {
        const oldestKey = osmDiscoveryCache.keys().next().value;
        if (oldestKey) osmDiscoveryCache.delete(oldestKey);
      }
      osmDiscoveryCache.set(cacheKey, {
        expiresAt: now + 15 * 60 * 1000,
        places: discovered,
        resolvedCenter,
      });

      res.json({places: discovered, resolvedCenter});
    } catch {
      res.json({places: [], resolvedCenter});
    }
  });

  app.post('/api/route', async (req: Request, res: Response) => {
    const body = req.body as {
      origin?: {lat?: unknown; lng?: unknown};
      destination?: {lat?: unknown; lng?: unknown};
      travelMode?: unknown;
    };
    const oLat = Number(body?.origin?.lat);
    const oLng = Number(body?.origin?.lng);
    const dLat = Number(body?.destination?.lat);
    const dLng = Number(body?.destination?.lng);
    if (
      !Number.isFinite(oLat) ||
      !Number.isFinite(oLng) ||
      !Number.isFinite(dLat) ||
      !Number.isFinite(dLng) ||
      oLat < -90 ||
      oLat > 90 ||
      dLat < -90 ||
      dLat > 90 ||
      oLng < -180 ||
      oLng > 180 ||
      dLng < -180 ||
      dLng > 180
    ) {
      res.status(400).json({error: 'Koordinat asal atau tujuan tidak valid.'});
      return;
    }

    const validModes = ['DRIVING', 'TWO_WHEELER', 'WALKING', 'BICYCLING', 'TRANSIT'] as const;
    const travelMode = validModes.includes(body?.travelMode as (typeof validModes)[number])
      ? (body.travelMode as (typeof validModes)[number])
      : 'DRIVING';
    const osrmProfile =
      travelMode === 'WALKING' ? 'foot' : travelMode === 'BICYCLING' ? 'bike' : 'driving';

    try {
      const osrmUrl = `https://router.project-osrm.org/route/v1/${osrmProfile}/${oLng},${oLat};${dLng},${dLat}?overview=full&geometries=geojson&steps=true`;
      const osrmRes = await fetch(osrmUrl, {
        signal: AbortSignal.timeout(6000),
        headers: {'User-Agent': 'JelajahHSU/1.0'},
      });

      if (osrmRes.ok) {
        const osrmJson = (await osrmRes.json()) as {
          code?: string;
          routes?: Array<{
            distance?: number;
            duration?: number;
            geometry?: {coordinates?: Array<[number, number]>};
            legs?: Array<{
              steps?: Array<{
                distance?: number;
                duration?: number;
                name?: string;
                maneuver?: {type?: string; modifier?: string; location?: [number, number]};
              }>;
            }>;
          }>;
        };
        const route = osrmJson.routes?.[0];
        if (osrmJson.code === 'Ok' && route) {
          const pathPoints = (route.geometry?.coordinates ?? []).map(([lon, lat]) => ({lat, lng: lon}));
          const rawSteps = route.legs?.[0]?.steps ?? [];
          const steps = rawSteps.map((st, idx) => ({
            index: idx + 1,
            instruction: formatOsrmStepInstruction(st),
            distanceMeters: Math.round(Number(st.distance ?? 0)),
            durationSeconds: Math.max(1, Math.round(Number(st.duration ?? 0))),
            startLocation: st.maneuver?.location
              ? {lat: st.maneuver.location[1], lng: st.maneuver.location[0]}
              : undefined,
          }));
          const baseDuration = Number(route.duration ?? 300);
          const adjustedDuration =
            travelMode === 'TWO_WHEELER' ? Math.round(baseDuration * 0.85) : Math.round(baseDuration);

          res.json({
            distanceMeters: Math.round(Number(route.distance ?? haversineMetersServer({lat: oLat, lng: oLng}, {lat: dLat, lng: dLng}))),
            durationSeconds: Math.max(60, adjustedDuration),
            path: pathPoints.length > 1 ? pathPoints : [{lat: oLat, lng: oLng}, {lat: dLat, lng: dLng}],
            steps,
            fallback: false,
          });
          return;
        }
      }
    } catch {
      // Graceful fallback below
    }

    const directMeters = haversineMetersServer({lat: oLat, lng: oLng}, {lat: dLat, lng: dLng});
    const estimatedRoadMeters = Math.round(directMeters * 1.25);
    const speedMps =
      travelMode === 'WALKING'
        ? 1.35
        : travelMode === 'BICYCLING'
          ? 4.2
          : travelMode === 'TWO_WHEELER'
            ? 11.5
            : 10.5;
    const durationSeconds = Math.max(60, Math.round(estimatedRoadMeters / speedMps));

    res.json({
      distanceMeters: estimatedRoadMeters,
      durationSeconds,
      path: [
        {lat: oLat, lng: oLng},
        {lat: dLat, lng: dLng},
      ],
      steps: [
        {
          index: 1,
          instruction: 'Ikuti jalur menuju lokasi tujuan sesuai penanda peta',
          distanceMeters: estimatedRoadMeters,
          durationSeconds,
        },
        {
          index: 2,
          instruction: 'Tiba di lokasi tujuan',
          distanceMeters: 0,
          durationSeconds: 0,
        },
      ],
      fallback: true,
    });
  });

  app.get('/api/media/:filename', (req: Request, res: Response) => {
    const filename = typeof req.params.filename === 'string' ? req.params.filename : '';
    const extMatch = filename.match(/^[a-f0-9]{16}\.(jpg|png|webp)$/i);
    if (!extMatch) {
      res.status(404).end();
      return;
    }
    const candidateDirs = Array.from(new Set([MEDIA_DIR, PROJECT_MEDIA_DIR]));
    let resolvedFile: string | null = null;
    for (const dir of candidateDirs) {
      const candidate = path.resolve(dir, filename);
      if (candidate.startsWith(dir + path.sep) && fs.existsSync(candidate)) {
        resolvedFile = candidate;
        break;
      }
    }
    if (!resolvedFile) {
      res.status(404).end();
      return;
    }
    const ext = extMatch[1].toLowerCase();
    const contentType =
      ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(fs.readFileSync(resolvedFile));
  });

  app.post('/api/events/upload-media', (req: Request, res: Response) => {
    const body = req.body as {dataUrl?: unknown};
    const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl.trim() : '';
    const match = dataUrl.match(/^data:image\/(?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i);
    if (!match?.[1]) {
      res.status(400).json({error: 'Format gambar harus JPG, PNG, atau WebP.'});
      return;
    }
    const buf = Buffer.from(match[1], 'base64');
    if (buf.byteLength === 0 || buf.byteLength > 4 * 1024 * 1024) {
      res.status(400).json({error: 'Ukuran gambar maksimal 4 MB.'});
      return;
    }
    const ext = detectImageExtFromBuffer(buf);
    if (!ext) {
      res.status(400).json({error: 'Berkas gambar tidak valid atau rusak.'});
      return;
    }
    if (IS_SERVERLESS && buf.byteLength <= 1500 * 1024) {
      const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
      res.status(201).json({imageUrl: `data:${mime};base64,${buf.toString('base64')}`});
      return;
    }
    ensureDataFiles();
    const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
    const filename = `${hash}.${ext}`;
    const destPath = path.resolve(MEDIA_DIR, filename);
    if (!destPath.startsWith(MEDIA_DIR + path.sep)) {
      res.status(400).json({error: 'Lokasi penyimpanan tidak valid.'});
      return;
    }
    fs.writeFileSync(destPath, buf);
    res.status(201).json({imageUrl: `/api/media/${filename}`});
  });

  app.get('/api/reviews', (req: Request, res: Response) => {
    const placeId = typeof req.query.placeId === 'string' ? req.query.placeId.trim() : '';
    const all = readJson<CommunityReview[]>(REVIEWS_FILE, []);
    const filtered = placeId ? all.filter((r) => r.placeId === placeId) : all;
    filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({reviews: filtered});
  });

  app.post('/api/reviews', (req: Request, res: Response) => {
    const body = req.body as Partial<CommunityReview>;
    const placeId = typeof body.placeId === 'string' ? body.placeId.trim() : '';
    const placeName = typeof body.placeName === 'string' ? body.placeName.trim() : '';
    const authorName = typeof body.authorName === 'string' ? body.authorName.trim() : '';
    const comment = typeof body.comment === 'string' ? body.comment.trim() : '';
    const rating = Number(body.rating);
    const visitMode = body.visitMode === 'olahraga' ? 'olahraga' : 'wisata';

    if (!placeId || !placeName || !authorName || !comment || !Number.isFinite(rating) || rating < 1 || rating > 5) {
      res.status(400).json({error: 'Data ulasan tidak lengkap atau rating di luar rentang 1-5.'});
      return;
    }

    const newReview: CommunityReview = {
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      placeId: placeId.slice(0, 160),
      placeName: placeName.slice(0, 180),
      authorName: authorName.slice(0, 80),
      rating: Math.round(rating),
      comment: comment.slice(0, 1000),
      visitMode,
      createdAt: new Date().toISOString(),
    };

    const existing = readJson<CommunityReview[]>(REVIEWS_FILE, []);
    existing.unshift(newReview);
    writeJson(REVIEWS_FILE, existing);
    res.status(201).json({review: newReview});
  });

  app.put('/api/reviews/:id', (req: Request, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const existing = readJson<CommunityReview[]>(REVIEWS_FILE, []);
    const idx = existing.findIndex((r) => r.id === id);
    if (idx === -1) {
      res.status(404).json({error: 'Ulasan tidak ditemukan.'});
      return;
    }
    const body = req.body as Partial<CommunityReview>;
    const authorName = typeof body.authorName === 'string' ? body.authorName.trim() : existing[idx].authorName;
    const comment = typeof body.comment === 'string' ? body.comment.trim() : existing[idx].comment;
    const rating = body.rating !== undefined ? Number(body.rating) : existing[idx].rating;
    const visitMode =
      body.visitMode === 'olahraga' || body.visitMode === 'wisata'
        ? body.visitMode
        : existing[idx].visitMode;

    if (!authorName || !comment || !Number.isFinite(rating) || rating < 1 || rating > 5) {
      res.status(400).json({error: 'Data ulasan tidak valid atau rating di luar rentang 1-5.'});
      return;
    }

    const updated: CommunityReview = {
      ...existing[idx],
      authorName: authorName.slice(0, 80),
      comment: comment.slice(0, 1000),
      rating: Math.round(rating),
      visitMode,
    };
    existing[idx] = updated;
    writeJson(REVIEWS_FILE, existing);
    res.json({review: updated});
  });

  app.delete('/api/reviews/:id', (req: Request, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const existing = readJson<CommunityReview[]>(REVIEWS_FILE, []);
    const next = existing.filter((r) => r.id !== id);
    if (next.length === existing.length) {
      res.status(404).json({error: 'Ulasan tidak ditemukan.'});
      return;
    }
    writeJson(REVIEWS_FILE, next);
    res.json({deleted: true, id});
  });

  app.get('/api/events', (_req: Request, res: Response) => {
    const events = readJson<PeriodicEvent[]>(EVENTS_FILE, INITIAL_EVENTS);
    events.sort((a, b) => b.eventDate.localeCompare(a.eventDate));
    res.json({events});
  });

  app.post('/api/events', (req: Request, res: Response) => {
    const body = req.body as Partial<PeriodicEvent>;
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const summaryRaw = typeof body.summary === 'string' ? body.summary.trim() : '';
    const content = typeof body.content === 'string' ? body.content.trim() : '';
    const locationLabel = typeof body.locationLabel === 'string' ? body.locationLabel.trim() : '';
    const organizer = typeof body.organizer === 'string' ? body.organizer.trim() : '';
    const eventDate = typeof body.eventDate === 'string' ? body.eventDate.trim() : '';
    const participantsCount = Number(body.participantsCount ?? 0);

    const validCategories = ['Wisata', 'Olahraga Publik', 'Komunitas'] as const;
    const validFrequencies = ['Mingguan', 'Bulanan', 'Tahunan'] as const;
    const validDisplayModes = ['media-and-text', 'image-only', 'text-only'] as const;
    const category = validCategories.includes(body.category as PeriodicEvent['category'])
      ? (body.category as PeriodicEvent['category'])
      : 'Komunitas';
    const frequency = validFrequencies.includes(body.frequency as PeriodicEvent['frequency'])
      ? (body.frequency as PeriodicEvent['frequency'])
      : 'Bulanan';
    const displayMode = validDisplayModes.includes(body.displayMode as NonNullable<PeriodicEvent['displayMode']>)
      ? (body.displayMode as NonNullable<PeriodicEvent['displayMode']>)
      : 'media-and-text';

    const summary = summaryRaw || (displayMode === 'image-only' ? title : '');

    if (!title || !summary || !locationLabel || !organizer || !eventDate) {
      res.status(400).json({error: 'Mohon lengkapi judul, isi/ringkasan, lokasi, penyelenggara, dan tanggal kegiatan.'});
      return;
    }

    const fallbackImageByCategory: Record<PeriodicEvent['category'], string> = {
      Wisata: '/src/assets/images/event_festival_budaya_1796264324463.jpg',
      'Olahraga Publik': '/src/assets/images/event_lari_pagi_1796264323485.jpg',
      Komunitas: '/src/assets/images/event_desa_wisata_1796264325324.jpg',
    };

    const validatedUploadedOrLocalImg = validateSafeLocalEventImage(body.imageUrl);
    const resolvedImageUrl =
      displayMode === 'text-only'
        ? ''
        : validatedUploadedOrLocalImg ?? fallbackImageByCategory[category];

    const sourceUrl = validateSafeExternalUrl(body.sourceUrl);
    const sourceLabel =
      typeof body.sourceLabel === 'string' && body.sourceLabel.trim()
        ? body.sourceLabel.trim().slice(0, 80)
        : sourceUrl && sourceUrl.includes('instagram.com')
          ? 'Instagram @pariwisatahsu'
          : undefined;

    const newEvent: PeriodicEvent = {
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.slice(0, 140),
      summary: summary.slice(0, 280),
      content: (content || summary).slice(0, 1600),
      category,
      frequency,
      eventDate: eventDate.slice(0, 20),
      locationLabel: locationLabel.slice(0, 120),
      participantsCount: Number.isFinite(participantsCount) && participantsCount >= 0 ? Math.round(participantsCount) : 50,
      organizer: organizer.slice(0, 100),
      imageUrl: resolvedImageUrl,
      highlights: Array.isArray(body.highlights)
        ? body.highlights.filter((h): h is string => typeof h === 'string' && h.trim().length > 0).slice(0, 4)
        : ['Dokumentasi kegiatan dari rujukan berita resmi daerah'],
      sourceUrl,
      sourceLabel,
      displayMode,
    };

    const events = readJson<PeriodicEvent[]>(EVENTS_FILE, INITIAL_EVENTS);
    events.unshift(newEvent);
    writeJson(EVENTS_FILE, events);
    res.status(201).json({event: newEvent});
  });

  app.put('/api/events/:id', (req: Request, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const events = readJson<PeriodicEvent[]>(EVENTS_FILE, INITIAL_EVENTS);
    const idx = events.findIndex((ev) => ev.id === id);
    if (idx === -1) {
      res.status(404).json({error: 'Berita tidak ditemukan.'});
      return;
    }

    const current = events[idx];
    const body = req.body as Partial<PeriodicEvent>;
    const title = typeof body.title === 'string' ? body.title.trim() : current.title;
    const summaryRaw = typeof body.summary === 'string' ? body.summary.trim() : current.summary;
    const content = typeof body.content === 'string' ? body.content.trim() : current.content;
    const locationLabel = typeof body.locationLabel === 'string' ? body.locationLabel.trim() : current.locationLabel;
    const organizer = typeof body.organizer === 'string' ? body.organizer.trim() : current.organizer;
    const eventDate = typeof body.eventDate === 'string' ? body.eventDate.trim() : current.eventDate;

    const validCategories = ['Wisata', 'Olahraga Publik', 'Komunitas'] as const;
    const validFrequencies = ['Mingguan', 'Bulanan', 'Tahunan'] as const;
    const validDisplayModes = ['media-and-text', 'image-only', 'text-only'] as const;

    const category = validCategories.includes(body.category as PeriodicEvent['category'])
      ? (body.category as PeriodicEvent['category'])
      : current.category;
    const frequency = validFrequencies.includes(body.frequency as PeriodicEvent['frequency'])
      ? (body.frequency as PeriodicEvent['frequency'])
      : current.frequency;
    const displayMode = validDisplayModes.includes(body.displayMode as NonNullable<PeriodicEvent['displayMode']>)
      ? (body.displayMode as NonNullable<PeriodicEvent['displayMode']>)
      : current.displayMode ?? 'media-and-text';

    const summary = summaryRaw || (displayMode === 'image-only' ? title : '');
    if (!title || !summary || !locationLabel || !organizer || !eventDate) {
      res.status(400).json({error: 'Mohon lengkapi judul, ringkasan, lokasi, penyelenggara, dan tanggal.'});
      return;
    }

    const validatedUploadedOrLocalImg = validateSafeLocalEventImage(body.imageUrl);
    const fallbackImageByCategory: Record<PeriodicEvent['category'], string> = {
      Wisata: '/src/assets/images/event_festival_budaya_1796264324463.jpg',
      'Olahraga Publik': '/src/assets/images/event_lari_pagi_1796264323485.jpg',
      Komunitas: '/src/assets/images/event_desa_wisata_1796264325324.jpg',
    };
    const resolvedImageUrl =
      displayMode === 'text-only'
        ? ''
        : validatedUploadedOrLocalImg ?? (body.imageUrl === '' ? '' : current.imageUrl || fallbackImageByCategory[category]);

    const sourceUrl =
      body.sourceUrl === ''
        ? undefined
        : validateSafeExternalUrl(body.sourceUrl) ?? current.sourceUrl;
    const sourceLabel =
      typeof body.sourceLabel === 'string' && body.sourceLabel.trim()
        ? body.sourceLabel.trim().slice(0, 80)
        : sourceUrl && sourceUrl.includes('instagram.com')
          ? 'Instagram @pariwisatahsu'
          : current.sourceLabel;

    const updatedEvent: PeriodicEvent = {
      ...current,
      title: title.slice(0, 140),
      summary: summary.slice(0, 280),
      content: (content || summary).slice(0, 1600),
      category,
      frequency,
      eventDate: eventDate.slice(0, 20),
      locationLabel: locationLabel.slice(0, 120),
      organizer: organizer.slice(0, 100),
      imageUrl: resolvedImageUrl,
      highlights: Array.isArray(body.highlights)
        ? body.highlights.filter((h): h is string => typeof h === 'string' && h.trim().length > 0).slice(0, 4)
        : current.highlights,
      sourceUrl,
      sourceLabel,
      displayMode,
    };

    events[idx] = updatedEvent;
    writeJson(EVENTS_FILE, events);
    res.json({event: updatedEvent});
  });

  app.delete('/api/events/:id', (req: Request, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const events = readJson<PeriodicEvent[]>(EVENTS_FILE, INITIAL_EVENTS);
    const next = events.filter((ev) => ev.id !== id);
    if (next.length === events.length) {
      res.status(404).json({error: 'Berita tidak ditemukan.'});
      return;
    }
    writeJson(EVENTS_FILE, next);
    res.json({deleted: true, id});
  });

  app.post('/api/events/import-instagram', async (req: Request, res: Response) => {
    const body = req.body as {url?: unknown};
    const check = validateInstagramImportUrl(body?.url ?? 'https://www.instagram.com/pariwisatahsu/');
    if (!check.ok) {
      res.status(400).json({error: check.error});
      return;
    }

    const canonicalUrl = check.url.toString();

    // Case A: Profile link (e.g. https://www.instagram.com/pariwisatahsu/)
    if (!check.isPost) {
      const profileRes = await fetchInstagramWithFallbackUAs(`${canonicalUrl}embed/`, [
        'curl/8.5.0',
        'WhatsApp/2.24.6.77',
        'facebookexternalhit/1.1',
      ]);
      const profileCtx = profileRes?.ok ? parseProfileContextJson(profileRes.html) : null;

      if (profileCtx && profileCtx.posts.length > 0) {
        const cachedPosts = await Promise.all(
          profileCtx.posts.map(async (p) => ({
            shortcode: p.shortcode,
            postUrl: p.postUrl,
            imageUrl: p.rawImageUrl ? await downloadAndCacheInstagramImage(p.rawImageUrl) : undefined,
            caption: p.caption,
            eventDate: p.eventDate,
            isVideo: p.isVideo,
          }))
        );

        const usablePosts = cachedPosts.filter((p) => p.imageUrl || p.caption);
        const primary = usablePosts.find((p) => p.caption && p.imageUrl) ?? usablePosts[0];

        if (primary) {
          let resolvedCaption = primary.caption;
          if (!resolvedCaption) {
            const capRes = await fetchInstagramWithFallbackUAs(
              `https://www.instagram.com/p/${primary.shortcode}/embed/captioned/`,
              ['curl/8.5.0', 'WhatsApp/2.24.6.77']
            );
            if (capRes?.ok && capRes.html) {
              const {caption} = extractEmbedCaption(capRes.html);
              if (caption && !/welcome back to instagram|sign in/i.test(caption)) {
                resolvedCaption = caption;
                primary.caption = caption;
              }
            }
          }

          const firstSentence = resolvedCaption
            ? (resolvedCaption.split(/[.!?\n]/)[0]?.trim() ?? '')
            : '';
          const suggestedTitle =
            (firstSentence.length >= 8 && firstSentence.length <= 120 ? firstSentence : '') ||
            `${profileCtx.fullName} — Dokumentasi Kegiatan (${primary.eventDate})`;
          const suggestedSummary = resolvedCaption
            ? resolvedCaption.slice(0, 240)
            : `Dokumentasi terbaru dari akun resmi ${profileCtx.fullName} (@${profileCtx.username}) pada ${primary.eventDate}.`;
          const suggestedContent = resolvedCaption
            ? resolvedCaption.slice(0, 1500)
            : `Publikasi kegiatan dari ${profileCtx.fullName} (@${profileCtx.username}) di Instagram.`;

          res.json({
            fetchedFromInstagram: true,
            requiresManualInput: false,
            sourceUrl: primary.postUrl,
            sourceLabel: `Instagram @${profileCtx.username}`,
            extracted: {
              title: suggestedTitle.slice(0, 140),
              summary: suggestedSummary,
              content: suggestedContent,
              category: inferEventCategory(`${suggestedTitle} ${suggestedSummary}`),
              organizer: `${profileCtx.fullName} (@${profileCtx.username})`,
              locationLabel: 'Kab. Hulu Sungai Utara',
              eventDate: primary.eventDate,
              imageUrl: primary.imageUrl,
            },
            recentPosts: usablePosts,
            message: resolvedCaption
              ? `Berhasil mengambil ${usablePosts.length} postingan terbaru dari @${profileCtx.username}. Pilih salah satu postingan di bawah jika ingin mengganti.`
              : `Berhasil mengambil ${usablePosts.length} foto postingan terbaru dari @${profileCtx.username}. Pilih postingan di bawah dan lengkapi judul/teks jika postingan asli hanya berupa gambar.`,
          });
          return;
        }
      }
    }

    // Case B: Specific Post / Reel link (or profile fallback)
    const shortcode = check.shortcode;
    const embedUrl = shortcode
      ? `https://www.instagram.com/p/${shortcode}/embed/captioned/`
      : `${canonicalUrl}embed/captioned/`;
    const postUrl = shortcode ? `https://www.instagram.com/p/${shortcode}/` : canonicalUrl;

    let extractedTitle = '';
    let extractedCaption = '';
    let extractedRawImage = '';
    let extractedDate: string | undefined;
    let extractedUsername = check.username ?? 'pariwisatahsu';
    let resolvedPostUrl = canonicalUrl;

    const embedRes = await fetchInstagramWithFallbackUAs(embedUrl, [
      'curl/8.5.0',
      'WhatsApp/2.24.6.77',
    ]);
    if (embedRes?.ok && embedRes.html) {
      const embedImg = extractEmbedImage(embedRes.html);
      if (embedImg) extractedRawImage = embedImg;

      const {caption, username} = extractEmbedCaption(embedRes.html);
      if (caption && !/welcome back to instagram|sign in/i.test(caption)) {
        extractedCaption = caption;
      }
      if (username) extractedUsername = username;
    }

    const fbRes = await fetchInstagramWithFallbackUAs(postUrl, [
      'facebookexternalhit/1.1',
      'WhatsApp/2.24.6.77',
      'Twitterbot/1.0',
    ]);
    if (fbRes?.ok && fbRes.html) {
      const ogTitle = extractMetaTag(fbRes.html, 'property', 'og:title');
      const ogDesc = extractMetaTag(fbRes.html, 'property', 'og:description');
      const metaDesc = extractMetaTag(fbRes.html, 'name', 'description');
      const ogImage = extractMetaTag(fbRes.html, 'property', 'og:image');
      const ogUrl = extractMetaTag(fbRes.html, 'property', 'og:url');

      if (ogUrl && /^https:\/\/www\.instagram\.com\//i.test(ogUrl)) {
        resolvedPostUrl = ogUrl;
      }
      if (!extractedRawImage && ogImage && !/static\.cdninstagram\.com\/rsrc\.php/i.test(ogImage)) {
        extractedRawImage = ogImage;
      }
      if (ogTitle && !/login|page not found/i.test(ogTitle)) {
        extractedTitle = ogTitle
          .replace(/\s*[•|·]\s*Instagram.*$/i, '')
          .replace(/\s*(?:on|di)\s+Instagram(?:\s*:[\s\S]*)?$/i, '')
          .trim();
      }

      const rawMetaDesc = ogDesc || metaDesc;
      if (rawMetaDesc) {
        const parsedDate = parseInstagramMonthDate(rawMetaDesc);
        if (parsedDate) extractedDate = parsedDate;

        const userFromDesc = rawMetaDesc.match(/(?:\d+\s+comments?\s*-\s*|-\s*)?([A-Za-z0-9_.]+)\s+on\s+[A-Za-z]+\s+\d{1,2},\s+\d{4}/i);
        if (userFromDesc?.[1]) extractedUsername = userFromDesc[1];

        const colonIdx = rawMetaDesc.search(/on\s+[A-Za-z]+\s+\d{1,2},\s+\d{4}\s*:\s*/i);
        if (!extractedCaption && colonIdx >= 0) {
          const afterDate = rawMetaDesc
            .slice(colonIdx)
            .replace(/^on\s+[A-Za-z]+\s+\d{1,2},\s+\d{4}\s*:\s*/i, '')
            .replace(/^["'“]+|["'”]+$/g, '')
            .trim();
          if (afterDate.length > 3) {
            extractedCaption = afterDate;
          }
        }
      }
    }

    const cachedImageUrl = extractedRawImage
      ? await downloadAndCacheInstagramImage(extractedRawImage)
      : undefined;

    if (extractedCaption || cachedImageUrl) {
      const cleanLines = extractedCaption ? extractedCaption.trim() : '';
      const firstSentence = cleanLines ? (cleanLines.split(/[.!?\n]/)[0]?.trim() ?? '') : '';
      const dateSuffix = extractedDate ? ` (${extractedDate})` : '';
      const accountTitle = extractedTitle || `Bidang Pariwisata Kab. HSU (@${extractedUsername})`;
      const suggestedTitle =
        (firstSentence.length >= 10 && firstSentence.length <= 120 ? firstSentence : '') ||
        `${accountTitle}${dateSuffix}`;
      const suggestedSummary = cleanLines
        ? cleanLines.slice(0, 240)
        : `Dokumentasi kegiatan dari ${accountTitle}${dateSuffix}.`;
      const suggestedContent = cleanLines
        ? cleanLines.slice(0, 1500)
        : `Publikasi kegiatan dari ${accountTitle} di Instagram (${resolvedPostUrl}).`;
      const suggestedCategory = inferEventCategory(`${suggestedTitle} ${cleanLines}`);

      res.json({
        fetchedFromInstagram: true,
        requiresManualInput: false,
        sourceUrl: resolvedPostUrl,
        sourceLabel: `Instagram @${extractedUsername}`,
        extracted: {
          title: suggestedTitle.slice(0, 140),
          summary: suggestedSummary,
          content: suggestedContent,
          category: suggestedCategory,
          organizer: `${extractedTitle || 'Disporapar HSU'} (@${extractedUsername})`,
          locationLabel: 'Kab. Hulu Sungai Utara',
          eventDate: extractedDate,
          imageUrl: cachedImageUrl,
        },
        message: cleanLines && cachedImageUrl
          ? 'Foto dan teks berita dari tautan Instagram berhasil ditarik.'
          : cachedImageUrl
            ? 'Foto berhasil ditarik dari Instagram! Postingan tersebut tidak menyertakan teks caption panjang—Anda dapat langsung menerbitkan atau melengkapi judul dan ringkasannya.'
            : 'Data teks dari tautan Instagram berhasil ditarik.',
      });
      return;
    }

    res.json({
      fetchedFromInstagram: false,
      requiresManualInput: true,
      sourceUrl: canonicalUrl,
      sourceLabel: 'Instagram @pariwisatahsu',
      extracted: {
        organizer: 'Disporapar HSU (@pariwisatahsu)',
        locationLabel: 'Kab. Hulu Sungai Utara',
      },
      message:
        'Instagram membatasi akses otomatis dari server hosting saat ini (atau postingan bersifat privat). Silakan gunakan tombol "Tempel Teks Caption IG" dan "Unggah Foto / Poster IG" di bawah.',
    });
  });

  return app;
}
