"use client";

import { GoogleAnalytics } from "@next/third-parties/google";
import dynamic from "next/dynamic";
import { posthog } from "posthog-js";
import { PostHogProvider } from "posthog-js/react";
import { useEffect } from "react";

import { env } from "~/env";
import { GA_TRACKING_ID } from "~/lib/gtag";

const SuspendedPostHogPageView = dynamic(() => import("./pageview-tracker"), {
  ssr: false,
});

const Analytics: React.FC<RootLayoutProps> = ({ children }) => {
  useEffect(() => {
    if (env.NODE_ENV !== "production" || !env.NEXT_PUBLIC_POSTHOG_KEY) return;
    posthog.init(env.NEXT_PUBLIC_POSTHOG_KEY, {
      api_host: "/ingest",
      ui_host: "https://us.posthog.com",
      capture_pageview: false, // Disable automatic pageview capture, as we capture manually
      capture_pageleave: true,
    });
  }, []);

  if (env.NODE_ENV !== "production") return children;

  const content = (
    <>
      {GA_TRACKING_ID && <GoogleAnalytics gaId={GA_TRACKING_ID} />}
      {children}
    </>
  );

  if (!env.NEXT_PUBLIC_POSTHOG_KEY) return content;

  return (
    <PostHogProvider client={posthog}>
      <SuspendedPostHogPageView />
      {content}
    </PostHogProvider>
  );
};

export { Analytics };
export default Analytics;
