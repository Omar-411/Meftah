import type { ReactNode } from "react";
import { summarizeListing } from "@/domain/listing/summary";
import type { PublicListing } from "@/domain/listing/listing";

const Fact = ({ children }: { children: ReactNode }) => (
  <span className="font-semibold text-primary underline decoration-[#9bb8e0] decoration-2 underline-offset-[6px]">
    {children}
  </span>
);

/** The listing in one sentence, with the key facts underlined. */
export function ListingSentence({ listing }: { listing: PublicListing }) {
  const summary = summarizeListing(listing);
  const [first, second] = summary.highlights;

  return (
    <p className="max-w-[760px] font-display text-[22px] font-medium leading-snug tracking-tight text-on-surface-variant md:text-[28px]">
      {summary.article} <Fact>{summary.kind}</Fact>
      {summary.area && (
        <>
          {" "}de <Fact>{summary.area}</Fact>
        </>
      )}{" "}
      à <Fact>{listing.cityLabel}</Fact>
      {first && (
        <>
          , avec <Fact>{first}</Fact>
          {second && (
            <>
              {" "}et <Fact>{second}</Fact>
            </>
          )}
        </>
      )}
      .
    </p>
  );
}
