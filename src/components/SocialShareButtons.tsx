import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface SocialShareButtonsProps {
  floor: number;
  score: number;
  kills: number;
  heroName: string;
}

export function SocialShareButtons({ floor, score, kills, heroName }: SocialShareButtonsProps) {
  const [copied, setCopied] = useState(false);

  const shareText = `I reached Floor ${floor} in Emberfall as the ${heroName} (${score.toLocaleString()} pts · ${kills} slays). Can you beat my run?`;
  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
  const encText = encodeURIComponent(shareText);
  const encUrl = encodeURIComponent(shareUrl);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable in restricted frames
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {/* X (original logo & black brand button) */}
      <a
        href={`https://twitter.com/intent/tweet?text=${encText}&url=${encUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on X"
        className="inline-flex h-10 w-10 items-center justify-center bg-[#000000] text-white border border-white/25 hover:brightness-125 transition-all"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      </a>

      {/* Reddit (original orange brand button & Snoo mark) */}
      <a
        href={`https://www.reddit.com/submit?title=${encText}&url=${encUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on Reddit"
        className="inline-flex h-10 w-10 items-center justify-center bg-[#FF4500] text-white border border-white/20 hover:brightness-110 transition-all"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
          <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z" />
        </svg>
      </a>

      {/* Facebook (original blue brand button & f mark) */}
      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${encUrl}&quote=${encText}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on Facebook"
        className="inline-flex h-10 w-10 items-center justify-center bg-[#1877F2] text-white border border-white/20 hover:brightness-110 transition-all"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      </a>

      {/* WhatsApp (original green brand button & glyph) */}
      <a
        href={`https://api.whatsapp.com/send?text=${encText}%20${encUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on WhatsApp"
        className="inline-flex h-10 w-10 items-center justify-center bg-[#25D366] text-white border border-white/20 hover:brightness-105 transition-all"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
          <path d="M12.031 0C5.394 0 0 5.393 0 12.031c0 2.121.554 4.19 1.606 6.01L.012 24l6.102-1.601a11.98 11.98 0 0 0 5.917 1.546h.005C18.672 23.945 24 18.553 24 11.915 24 5.278 18.668 0 12.031 0zm0 21.855h-.004a9.93 9.93 0 0 1-5.06-1.385l-.363-.216-3.765.988 1.005-3.671-.236-.376a9.89 9.89 0 0 1-1.522-5.164c0-5.468 4.45-9.918 9.92-9.918 2.65 0 5.14 1.032 7.013 2.907a9.855 9.855 0 0 1 2.903 7.012c0 5.47-4.45 9.923-9.891 9.923zm5.438-7.427c-.298-.149-1.762-.869-2.035-.969-.273-.099-.472-.149-.67.149-.199.298-.77.969-.944 1.168-.174.199-.348.224-.646.075-.298-.149-1.258-.464-2.396-1.479-.886-.79-1.484-1.765-1.658-2.063-.174-.298-.018-.459.131-.607.134-.133.298-.348.447-.522.149-.174.199-.298.298-.497.099-.199.05-.373-.025-.522-.075-.149-.67-1.615-.919-2.212-.242-.581-.488-.502-.67-.511l-.571-.01c-.199 0-.522.075-.795.373-.273.298-1.043 1.019-1.043 2.485 0 1.466 1.068 2.882 1.217 3.081.149.199 2.101 3.209 5.091 4.5.711.307 1.266.49 1.699.628.714.227 1.364.195 1.878.118.573-.086 1.762-.72 2.01-1.416.248-.696.248-1.292.174-1.416-.074-.124-.273-.199-.571-.348z" />
        </svg>
      </a>

      {/* Copy share text */}
      <button
        type="button"
        onClick={handleCopy}
        aria-label="Copy score summary"
        className="inline-flex h-10 items-center gap-1.5 px-3 bg-[#22293a] text-[#eef1f6] border border-[#3a4663] text-xs font-semibold hover:bg-[#2c354b] transition-colors whitespace-nowrap shrink-0"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-[#4ade80]" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}
