import React from 'react';

export const WorkspaceSkeleton: React.FC = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4" aria-busy="true" aria-label="Loading workspace">
    <div className="bento-card p-5 lg:col-span-5 h-44 skeleton-shimmer" />
    <div className="bento-card p-5 lg:col-span-3 h-44 skeleton-shimmer" />
    <div className="bento-card p-5 lg:col-span-4 h-44 skeleton-shimmer" />
    <div className="bento-card p-5 lg:col-span-4 h-56 skeleton-shimmer" />
    <div className="bento-card p-5 lg:col-span-5 h-56 skeleton-shimmer" />
    <div className="bento-card p-5 lg:col-span-3 h-56 skeleton-shimmer" />
  </div>
);
