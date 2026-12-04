import { ConflictException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import {
  db,
  contents,
  datasets,
  datasetVersions,
  navigationMenus,
  options,
  themeSettings,
  id,
  now,
  log,
} from './db';
import { getContent, listContent, saveContent } from './content';
import { requireRole } from './auth';
import { assertSiteWritable } from './publication';
import type { User } from '../../../packages/shared/src/index';
import type { CoreBlock, NavigationItem } from '../../../packages/shared/src/theme';

const key = 'materialyou-demo-v1';
type DemoLedger = {
  content: { id: string; slug: string; version: number }[];
  datasetId: string;
  menuIds: string[];
  importedAt: string;
  media: never[];
};
const block = (type: CoreBlock['type'], props: Record<string, unknown>): CoreBlock => ({
  id: id(),
  type,
  version: 1,
  props,
});
const paragraph = (content: string) => block('core/paragraph', { content });
const notice =
  'DEMO FIKTIF · Universitas Contoh. Semua nama dan isi di halaman ini merupakan contoh untuk penyuntingan, bukan informasi institusi nyata.';

export function materialYouDemoStatus() {
  const ledger = db.select().from(options).where(eq(options.key, key)).get()?.value as
    | DemoLedger
    | undefined;
  return ledger ? { ...ledger, imported: true } : { imported: false, content: [], media: [] };
}

export function importMaterialYouDemo(user: User) {
  requireRole(user, 'administrator');
  const existing = materialYouDemoStatus();
  if (existing.imported) return existing;
  return db.transaction((tx) => {
    assertSiteWritable();
    const datasetId = id(),
      date = now();
    const columns = ['nama', 'jabatan', 'unit', 'profil'];
    const rows = Array.from({ length: 14 }, (_, index) => ({
      nama: `Staf Contoh ${String(index + 1).padStart(2, '0')} (Demo)`,
      jabatan: index % 2 ? 'Tenaga kependidikan (contoh)' : 'Dosen (contoh)',
      unit: index % 2 ? 'Administrasi (contoh)' : 'Fakultas Contoh',
      profil: '',
    }));
    const dataset = {
      id: datasetId,
      name: 'MaterialYou · Staf sintetis (Demo)',
      columns,
      rows,
      createdAt: date,
    };
    tx.insert(datasets).values(dataset).run();
    tx.insert(datasetVersions)
      .values({
        id: id(),
        datasetId,
        version: 1,
        data: dataset,
        publicColumns: columns,
        aiColumns: [],
        createdAt: date,
      })
      .run();
    const definitions = [
      {
        slug: 'beranda',
        title: 'Universitas Contoh (Demo)',
        template: 'front-page',
        body: [
          paragraph(
            'Contoh portal universitas untuk pendidikan, penelitian, dan pengabdian. Ganti identitas, narasi, serta foto dengan materi resmi institusi.',
          ),
        ],
      },
      {
        slug: 'profil',
        title: 'Profil Universitas Contoh (Demo)',
        template: 'university-profile',
        body: [
          paragraph(
            'Gunakan bagian ini untuk sejarah, visi, misi, tata kelola, dan dokumen resmi universitas. Akreditasi dan peringkat tidak disertakan karena belum ada sumber terverifikasi.',
          ),
        ],
      },
      {
        slug: 'fakultas',
        title: 'Fakultas Contoh (Demo)',
        template: 'university-faculty',
        body: [
          paragraph(
            'Profil fakultas, kepemimpinan, dan bidang keilmuan diisi oleh pengelola institusi.',
          ),
        ],
      },
      {
        slug: 'program',
        title: 'Program Studi Contoh (Demo)',
        template: 'university-program',
        body: [
          paragraph(
            'Jenjang: Sarjana (contoh). Lengkapi kurikulum, capaian pembelajaran, dan kontak dengan data resmi sebelum publikasi.',
          ),
        ],
      },
      {
        slug: 'penerimaan',
        title: 'Penerimaan Mahasiswa (Demo)',
        template: 'university-admissions',
        body: [
          paragraph(
            'Contoh informasi penerimaan. Jalur, persyaratan, jadwal, biaya, dan beasiswa menunggu persetujuan pengelola. Tidak ada formulir pendaftaran atau tenggat yang dibuat otomatis.',
          ),
        ],
      },
      {
        slug: 'penelitian',
        title: 'Penelitian dan Publikasi (Demo)',
        template: 'university-research',
        body: [
          paragraph(
            'Sajikan bidang riset, publikasi, dan hasil inovasi yang sudah diverifikasi. Contoh ini tidak memuat klaim capaian atau kemitraan.',
          ),
        ],
      },
      {
        slug: 'pengabdian',
        title: 'Pengabdian Masyarakat (Demo)',
        template: 'university-community',
        body: [
          paragraph(
            'Tambahkan program pengabdian, lokasi kegiatan, serta laporan yang telah disetujui untuk publikasi.',
          ),
        ],
      },
      {
        slug: 'kampus',
        title: 'Kehidupan Kampus (Demo)',
        template: 'university-campus',
        body: [
          paragraph(
            'Tambahkan foto kampus milik institusi melalui Media Library. Tidak ada foto stok atau gambar kampus rekaan dalam demo ini.',
          ),
        ],
      },
      {
        slug: 'direktori',
        title: 'Direktori Staf Sintetis (Demo)',
        template: 'university-directory',
        body: [
          block('core/data-grid', {
            source: { type: 'dataset', id: datasetId },
            fieldMapping: {
              title: 'nama',
              description: 'jabatan',
              category: 'unit',
              href: 'profil',
            },
            responsive: { desktop: 4, tablet: 2, mobile: 1 },
            limit: 8,
            pagination: true,
            variant: 'directory',
          }),
        ],
      },
      {
        slug: 'laporan',
        title: 'Laporan Institusi (Demo)',
        template: 'university-report',
        body: [
          paragraph(
            'Belum ada data laporan terverifikasi. Hubungkan dataset yang telah disetujui, lalu tambahkan sumber, satuan, periode, grafik, dan tabel.',
          ),
        ],
      },
      {
        slug: 'berita',
        title: 'Menyiapkan Portal Universitas (Demo)',
        template: '',
        category: 'Berita',
        body: [
          paragraph(
            'Contoh berita redaksi: halaman ini menunjukkan susunan judul, tanggal, dan isi artikel. Ganti dengan kegiatan kampus yang telah dikonfirmasi.',
          ),
        ],
      },
      {
        slug: 'pengumuman',
        title: 'Panduan Mengisi Konten Portal (Demo)',
        template: '',
        category: 'Pengumuman',
        body: [
          paragraph(
            'Periksa identitas, tautan, dan sumber informasi sebelum menerbitkan konten. Semua halaman demo disimpan sebagai draft.',
          ),
        ],
      },
    ];
    const records = definitions.map((definition) =>
      saveContent(user, {
        type: definition.category ? 'post' : 'page',
        title: definition.title,
        slug: `materialyou-demo-${definition.slug}`,
        template: definition.template,
        status: 'draft',
        excerpt: `${notice} ${definition.title}`,
        blocks: [paragraph(notice), ...definition.body],
        categories: definition.category ? [definition.category] : [],
        tags: ['MaterialYou Demo'],
      }),
    );
    const link = (slug: string, label: string): NavigationItem => ({
      id: id(),
      label,
      url: `/${records.find((item) => item.slug === `materialyou-demo-${slug}`)!.slug}/`,
    });
    const primary: NavigationItem[] = [
      link('profil', 'Profil'),
      {
        ...link('fakultas', 'Pendidikan'),
        children: [link('fakultas', 'Fakultas'), link('program', 'Program studi')],
      },
      link('penelitian', 'Penelitian'),
      link('pengabdian', 'Pengabdian'),
      link('kampus', 'Kehidupan kampus'),
    ];
    const menus = [
      { name: 'MaterialYou Demo · Utama', items: primary },
      {
        name: 'MaterialYou Demo · Program studi',
        items: [link('program', 'Jelajahi program studi')],
      },
      { name: 'MaterialYou Demo · Profil', items: [link('profil', 'Tentang universitas')] },
      {
        name: 'MaterialYou Demo · Penerimaan',
        items: [link('penerimaan', 'Informasi penerimaan')],
      },
      {
        name: 'MaterialYou Demo · Akses cepat',
        items: [
          link('program', 'Program studi'),
          link('direktori', 'Direktori staf'),
          link('penelitian', 'Penelitian'),
          link('laporan', 'Laporan institusi'),
        ],
      },
    ].map((menu) => {
      const menuId = id();
      tx.insert(navigationMenus)
        .values({
          ...menu,
          id: menuId,
          revision: 1,
          publishedRevision: 0,
          published: [],
          updatedAt: date,
        })
        .run();
      return menuId;
    });
    const ledger: DemoLedger = {
      content: records.map(({ id, slug, version }) => ({ id, slug, version })),
      datasetId,
      menuIds: menus,
      importedAt: date,
      media: [],
    };
    tx.insert(options).values({ key, value: ledger }).run();
    log(
      user.id,
      'theme.demo.imported',
      'zeropress-materialyou: draft content only; no media or homepage changes',
    );
    return { ...ledger, imported: true };
  });
}

export function rollbackMaterialYouDemo(user: User) {
  requireRole(user, 'administrator');
  return db.transaction((tx) => {
    assertSiteWritable();
    const ledger = tx.select().from(options).where(eq(options.key, key)).get()?.value as
      | DemoLedger
      | undefined;
    if (!ledger) return { removed: false };
    const references = [
      ledger.datasetId,
      ...ledger.menuIds,
      ...ledger.content.flatMap((item) => [item.id, `/${item.slug}/`]),
    ];
    const refers = (value: unknown) =>
      references.some((reference) => JSON.stringify(value).includes(reference));
    for (const record of ledger.content) {
      const item = getContent(record.id);
      if (item.version !== record.version || item.status !== 'draft')
        throw new ConflictException(
          'Demo content was edited or published. Keep it, or restore the original draft before rollback.',
        );
    }
    if (
      listContent().some(
        (item) => !ledger.content.some((record) => record.id === item.id) && refers(item),
      )
    )
      throw new ConflictException(
        'Other content references the demo. Remove those references first.',
      );
    if (
      tx
        .select()
        .from(themeSettings)
        .all()
        .some((state) => refers([state.draft, state.published]))
    )
      throw new ConflictException(
        'A theme references the demo. Detach its homepage, menus or dataset first.',
      );
    for (const menu of tx.select().from(navigationMenus).all()) {
      if (ledger.menuIds.includes(menu.id)) {
        if (menu.revision !== 1 || menu.publishedRevision !== 0)
          throw new ConflictException('A demo menu was edited or published. Rollback refused.');
      } else if (refers([menu.items, menu.published]))
        throw new ConflictException('Another menu references demo content.');
    }
    const versions = tx
      .select()
      .from(datasetVersions)
      .where(eq(datasetVersions.datasetId, ledger.datasetId))
      .all();
    if (versions.length !== 1 || versions[0].version !== 1)
      throw new ConflictException('The demo dataset was changed. Rollback refused.');
    for (const record of ledger.content)
      tx.delete(contents).where(eq(contents.id, record.id)).run();
    for (const menuId of ledger.menuIds)
      tx.delete(navigationMenus).where(eq(navigationMenus.id, menuId)).run();
    tx.delete(datasets).where(eq(datasets.id, ledger.datasetId)).run();
    tx.delete(options).where(eq(options.key, key)).run();
    log(user.id, 'theme.demo.rolled-back', 'zeropress-materialyou');
    return { removed: true };
  });
}
