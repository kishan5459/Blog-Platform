import { ImagePlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';

import { Editor } from '@/components/editor';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/misc';
import { api } from '@/lib/api';
import { useApiMutation, useBlogForEdit } from '@/lib/queries';
import { cn, excerpt } from '@/lib/utils';

import type { Blog, BlogStatus } from '@/lib/types';

const MAX_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const BannerPicker = ({
  url,
  onPick,
}: {
  url?: string;
  onPick: (file: File) => void;
}) => {
  const pick = (file?: File) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      toast.error('Choose a PNG, JPEG or WebP image');
    } else if (file.size > MAX_BYTES) {
      toast.error('The image must be smaller than 2MB');
    } else {
      onPick(file);
    }
  };
  return (
    <label
      className={cn(
        'group has-focus-visible:ring-ring/50 relative block cursor-pointer overflow-hidden rounded-xl has-focus-visible:ring-[3px]',
        !url &&
          'text-muted-foreground hover:bg-accent/50 border-2 border-dashed',
      )}
    >
      <input
        type='file'
        accept={IMAGE_TYPES.join(',')}
        aria-label='Banner image'
        className='sr-only'
        onChange={(event) => pick(event.target.files?.[0])}
      />
      {url ? (
        <>
          <img
            src={url}
            alt='Banner preview'
            className='aspect-[21/9] w-full object-cover'
          />
          <span className='absolute inset-0 grid place-items-center bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100'>
            Change banner
          </span>
        </>
      ) : (
        <span className='grid aspect-[21/9] place-content-center justify-items-center gap-2 text-sm'>
          <ImagePlus /> Add a banner image (PNG, JPEG or WebP, up to 2MB)
        </span>
      )}
    </label>
  );
};

const Form = ({ blog }: { blog?: Blog }) => {
  const navigate = useNavigate();
  const [title, setTitle] = useState(blog?.title ?? '');
  const [content, setContent] = useState(blog?.content ?? '');
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<string>();

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const save = useApiMutation((status: BlogStatus) => {
    const form = new FormData();
    form.set('title', title.trim());
    form.set('content', content);
    form.set('status', status);
    if (file) form.set('banner_image', file);
    return blog
      ? api.put(`/blogs/${blog.slug}`, form)
      : api.post('/blogs', form);
  }, 'Blog saved');

  const submit = (status: BlogStatus) => {
    if (!file && !blog) return toast.error('Add a banner image');
    if (!title.trim()) return toast.error('Add a title');
    if (!excerpt(content)) return toast.error('Write some content');
    save.mutate(status, { onSuccess: () => navigate('/admin/blogs') });
  };

  return (
    <div className='mx-auto grid max-w-3xl gap-6'>
      <BannerPicker
        url={preview ?? blog?.banner.url}
        onPick={setFile}
      />
      <textarea
        aria-label='Title'
        placeholder='Blog title'
        rows={1}
        maxLength={180}
        value={title}
        // A title is one line of text that may wrap
        onChange={(event) => setTitle(event.target.value.replace(/\n/g, ' '))}
        className='placeholder:text-muted-foreground field-sizing-content w-full resize-none overflow-hidden pb-1 text-3xl font-semibold outline-none md:text-4xl'
      />
      <Editor
        content={content}
        onChange={setContent}
      />
      <div className='bg-background sticky bottom-0 z-10 flex justify-end gap-2 py-4'>
        <Button
          variant='outline'
          disabled={save.isPending}
          onClick={() => submit('draft')}
        >
          Save as draft
        </Button>
        <Button
          disabled={save.isPending}
          onClick={() => submit('published')}
        >
          {blog?.status === 'published' ? 'Save changes' : 'Publish'}
        </Button>
      </div>
    </div>
  );
};

export const BlogEditor = () => {
  const { slug = '' } = useParams();
  const query = useBlogForEdit(slug);

  if (!slug) return <Form key='new' />;
  return (
    <QueryState query={query}>
      {query.data && (
        <Form
          key={slug}
          blog={query.data}
        />
      )}
    </QueryState>
  );
};
