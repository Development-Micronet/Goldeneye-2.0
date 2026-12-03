import React from "react";

interface PageLoaderProps {
    message?: string;
}

/** Lightweight full-screen Suspense fallback shown while lazy route chunks load. */
export const PageLoader: React.FC<PageLoaderProps> = ({ message = "Loading..." }) => (
    <div
        role="status"
        aria-live="polite"
        aria-label={message}
        className="flex h-screen w-full flex-col items-center justify-center gap-3 bg-gray-50 select-none"
    >
        <div className="relative flex h-12 w-12 items-center justify-center">
            <div className="border-primary/20 absolute inset-0 rounded-full border-4" />
            <div className="border-primary h-12 w-12 animate-spin rounded-full border-4 border-t-transparent" />
        </div>
        <p className="text-xs font-medium tracking-wide text-gray-500">{message}</p>
    </div>
);