import { Skeleton } from '@/components/ui/Skeleton';

export function BookGridSkeleton() {
  return (
    <div className="black-book-grid" aria-label="Loading books">
      {Array.from({ length: 4 }, (_, index) => (
        <article className="black-book-card black-book-card-skeleton" key={index}>
          <Skeleton height="145px" radius="9px" />
          <div>
            <Skeleton width="82px" height="9px" />
            <Skeleton height="16px" />
            <Skeleton height="12px" />
            <Skeleton width="75%" height="12px" />
            <Skeleton width="45%" height="10px" />
          </div>
        </article>
      ))}
    </div>
  );
}
