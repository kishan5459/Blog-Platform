import { ThumbsUp, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Avatar } from '@/components/ui/misc';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApiMutation, useLikes } from '@/lib/queries';
import { cn, timeAgo } from '@/lib/utils';

import type { Comment } from '@/lib/types';

interface Props {
  comment: Comment;
  /** Show which post the comment belongs to (admin lists) */
  showBlog?: boolean;
}

export const CommentItem = ({ comment, showBlog }: Props) => {
  const { user } = useAuth();
  const { isLiked, toggle, isPending } = useLikes();
  const [confirming, setConfirming] = useState(false);
  const remove = useApiMutation(
    () => api.delete(`/comments/${comment._id}`),
    'Comment removed',
  );

  const liked = isLiked('comment', comment._id);
  const canRemove =
    user && (user.role === 'admin' || user._id === comment.user?._id);

  return (
    <li className='flex flex-wrap gap-4 border-b px-4 py-5 last:border-b-0'>
      <Avatar
        user={comment.user}
        className='rounded-full'
      />
      <div className='min-w-0 grow basis-60'>
        <p className='text-muted-foreground text-sm'>
          {comment.user ? `@${comment.user.username}` : <i>Account deleted</i>}
          <span className='mx-2'>•</span>
          {timeAgo(comment.createdAt)}
        </p>
        <p className='mt-1 break-words whitespace-pre-wrap'>
          {comment.content}
        </p>
        <div className='mt-2 flex gap-1'>
          <Button
            variant='ghost'
            size='sm'
            aria-label='Like comment'
            aria-pressed={liked}
            disabled={isPending}
            onClick={() => toggle('comment', comment._id)}
          >
            <ThumbsUp className={cn(liked && 'fill-primary text-primary')} />
            {comment.likesCount > 0 && comment.likesCount}
          </Button>
          {canRemove && (
            <Button
              variant='ghost'
              size='sm'
              onClick={() => setConfirming(true)}
            >
              <Trash2 /> Remove
            </Button>
          )}
        </div>
      </div>

      {showBlog && comment.blog && (
        <Link
          to={`/blogs/${comment.blog.slug}`}
          className='text-muted-foreground hover:text-foreground flex w-72 gap-3 text-sm'
        >
          <img
            src={comment.blog.banner.url}
            alt=''
            className='h-16 w-28 shrink-0 rounded-md object-cover'
          />
          <span className='line-clamp-3'>{comment.blog.title}</span>
        </Link>
      )}

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title='Remove Comment?'
        description='This action cannot be undone. The comment will be removed permanently.'
        onConfirm={() => remove.mutate()}
      />
    </li>
  );
};
