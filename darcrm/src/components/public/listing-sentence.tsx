import type { ReactNode } from "react";
import { summarizeListing } from "@/domain/listing/summary";
import type { PublicListing } from "@/domain/listing/listing";

const Fact = ({ children }: { children: ReactNode }) => (
  <span className="mx-0.5 inline-block rounded-lg border border-[#9bb8e0] bg-surface-container-lowest px-2.5 align-baseline leading-[1.35] text-primary shadow-[0_1px_2px_rgba(23,64,124,0.12)] [box-decoration-break:clone]">
    {children}
  </span>
);

/** The listing in one sentence, with the key facts underlined the same way as in the home search. */
export function ListingSentence({ listing }: { listing: PublicListing }) {
  const summary = summarizeListing(listing);
  const [first, second] = summary.highlights;

  return (
    <p className="max-w-[760px] font-display text-[24px] font-medium leading-[46px] tracking-tight text-outline md:text-[32px] md:leading-[58px]">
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
