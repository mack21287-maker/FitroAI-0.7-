// @ts-nocheck
import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en" style={{ height: "100%" }}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no"
        />
        <title>Fitro — Understanding first. Memorization second.</title>
        <meta
          name="description"
          content="Fitro is an AI-powered study companion for medical and MD students. Analogy first. Plain language second. Exam depth third."
        />
        <link rel="icon" href="/assets/assets/images/favicon.png" type="image/png" />
        <link rel="apple-touch-icon" href="/assets/assets/images/icon.png" />
        <meta name="theme-color" content="#FAF8F3" />
        <meta property="og:title" content="Fitro — Understanding first. Memorization second." />
        <meta property="og:description" content="An AI study companion for medical and MD students. Analogy first, plain language second, exam depth third." />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="/assets/assets/images/icon.png" />
        <meta name="twitter:card" content="summary_large_image" />
        {/*
          Disable body scrolling on web to make ScrollView components work correctly.
          If you want to enable scrolling, remove `ScrollViewStyleReset` and
          set `overflow: auto` on the body style below.
        */}
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              body > div:first-child { position: fixed !important; top: 0; left: 0; right: 0; bottom: 0; }
              [role="tablist"] [role="tab"] * { overflow: visible !important; }
              [role="heading"], [role="heading"] * { overflow: visible !important; }
            `,
          }}
        />
      </head>
      <body
        style={{
          margin: 0,
          height: "100%",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {children}
      </body>
    </html>
  );
}
