import { db, contents, revisions, taxonomies, id, now } from './db';
import { contentSchema } from '../../../packages/shared/src/index';

export function seedContent(authorId: string) {
  const samples = [
    {
      title: 'A slower approach to making things',
      slug: 'a-slower-approach',
      category: 'Journal',
      status: 'published',
      image: 'landscape',
      excerpt:
        'Good work takes a little breathing room. A few thoughts on finding a more intentional creative rhythm.',
    },
    {
      title: 'Small spaces, big possibilities',
      slug: 'small-spaces-big-possibilities',
      category: 'Design',
      status: 'published',
      image: 'interior',
      excerpt: 'Finding beauty in the everyday, and making room for the things that matter.',
    },
    {
      title: 'Notes from the coast',
      slug: 'notes-from-the-coast',
      category: 'Travel',
      status: 'draft',
      image: 'coast',
      excerpt: 'A collection of places, people, and quiet moments by the water.',
    },
    {
      title: 'Building a more thoughtful web',
      slug: 'a-more-thoughtful-web',
      category: 'Technology',
      status: 'draft',
      image: 'architecture',
      excerpt: 'Less noise. More intention. A small manifesto for the websites we want to visit.',
    },
    {
      title: 'About this little corner of the internet',
      slug: 'about',
      category: '',
      status: 'published',
      type: 'page',
      image: '',
      excerpt: 'An independent journal about creativity, design, and living with intention.',
    },
  ];
  for (const sample of samples) {
    const contentId = id(),
      date = now();
    const data = contentSchema.parse({
      ...sample,
      type: sample.type || 'post',
      categories: sample.category ? [sample.category] : [],
      featuredImage: sample.image ? `/uploads/sample-${sample.image}.svg` : '',
      blocks: [
        { id: id(), type: 'Heading', version: 1, props: { text: sample.title, level: 2 } },
        { id: id(), type: 'Paragraph', version: 1, props: { text: sample.excerpt } },
        {
          id: id(),
          type: 'Paragraph',
          version: 1,
          props: {
            text: 'There is something to be said for taking your time. For noticing the light as it moves across a room, for choosing the right word, for making something simply because you believe it deserves to exist. This is a space for those small discoveries. Make yourself at home.',
          },
        },
      ],
    });
    db.insert(contents)
      .values({
        id: contentId,
        type: data.type,
        slug: data.slug,
        status: data.status,
        authorId,
        data,
        version: 1,
        createdAt: date,
        updatedAt: date,
        publishedAt: data.status === 'published' ? date : null,
      })
      .run();
    db.insert(revisions)
      .values({ id: id(), contentId, data, version: 1, createdAt: date, autosave: false })
      .run();
  }
  for (const name of ['Journal', 'Design', 'Travel', 'Technology'])
    db.insert(taxonomies)
      .values({ id: id(), kind: 'category', name, slug: name.toLowerCase(), description: '' })
      .run();
}
