import type { CSSProperties } from "react";
import { createFileRoute } from "@tanstack/react-router";
import capturedCSS from "../styles/site.css?raw";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Login" }] }),
  staticData: { importedDocument: { html: { "className": "light", "dir": "ltr", "lang": "en", "style": { colorScheme: "light" } as import("react").CSSProperties }, body: { "className": "\x66lex \x6din-h-dvh \x66lex-col" } } },
  component: Index,
});

function Index() {
  return (
    <>
      <style>{capturedCSS}</style>
      <ImportedSectionCookieBanner />
      <div className="isolate flex min-h-0 flex-1 flex-col">
        <span hidden />
        <div className={"fixed right-4 z-50 flex flex-col-reverse gap-3 transition-opacity ease-out \x6dotion-reduce:\x74ransition-none \x6dax-md:\x6ceft-4 \x6dax-md:\x69tems-center duration-200"} style={{ bottom: "max(1rem, calc(var(--mobile-bottom-chrome-inset, 0px) + 0.75rem))" }} />
        <div className="contents">
          <div className="flex min-h-dvh flex-col">
            <div className="grid flex-1 lg:grid-cols-2">
              <div className={"flex justify-center px-4 py-10 [@\x6dedia(\x6din-height:\x3700px)]:\x70y-20"}>
                <main className={"\x66ocus-visible:\x72ing-focus-pulse min-w-0 \x6futline-hidden \x66ocus-visible:\x72ing-inset relative flex w-full max-w-[350px] flex-col items-start justify-center \x66ocus-visible:\x72ing-0"} id="main-content" tabIndex={-1}>
                  <div className="mb-6">
                    <svg className="shrink-0 overflow-visible flex h-13" role="img" viewBox="0 0 23 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Lovable">
                      <defs>
                        <clipPath id="_r_6_-heart" clipPathUnits="userSpaceOnUse">
                          <path clipRule="evenodd" d="M6.89785 0C10.7074 0 13.7957 3.17898 13.7957 7.10046V9.79908H16.0913C19.9009 9.79908 22.9892 12.9781 22.9892 16.8995C22.9892 20.821 19.9009 24 16.0913 24H0V7.10046C0 3.17898 3.08827 0 6.89785 0Z" />
                        </clipPath>
                        <radialGradient id="_r_6_-0" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(10.084 12.811) scale(27.376 27.791)">
                          <stop offset="0" stopColor="#4B73FF" stopOpacity="1" />
                          <stop offset="0.1625" stopColor="#4B73FF" stopOpacity="0.9984" />
                          <stop offset="0.2417" stopColor="#4B73FF" stopOpacity="0.9911" />
                          <stop offset="0.3042" stopColor="#4B73FF" stopOpacity="0.9716" />
                          <stop offset="0.3333" stopColor="#4B73FF" stopOpacity="0.9543" />
                          <stop offset="0.3583" stopColor="#4B73FF" stopOpacity="0.9331" />
                          <stop offset="0.3833" stopColor="#4B73FF" stopOpacity="0.9052" />
                          <stop offset="0.4083" stopColor="#4B73FF" stopOpacity="0.8697" />
                          <stop offset="0.4375" stopColor="#4B73FF" stopOpacity="0.8177" />
                          <stop offset="0.4625" stopColor="#4B73FF" stopOpacity="0.7633" />
                          <stop offset="0.4917" stopColor="#4B73FF" stopOpacity="0.6902" />
                          <stop offset="0.5042" stopColor="#4B73FF" stopOpacity="0.6547" />
                          <stop offset="0.5417" stopColor="#4B73FF" stopOpacity="0.5458" />
                          <stop offset="0.6" stopColor="#4B73FF" stopOpacity="0.3687" />
                          <stop offset="0.6208" stopColor="#4B73FF" stopOpacity="0.3143" />
                          <stop offset="0.6292" stopColor="#4B73FF" stopOpacity="0.2888" />
                          <stop offset="0.6375" stopColor="#4B73FF" stopOpacity="0.2708" />
                          <stop offset="0.6542" stopColor="#4B73FF" stopOpacity="0.226" />
                          <stop offset="0.6583" stopColor="#4B73FF" stopOpacity="0.2219" />
                          <stop offset="0.6667" stopColor="#4B73FF" stopOpacity="0.1993" />
                          <stop offset="0.675" stopColor="#4B73FF" stopOpacity="0.1859" />
                          <stop offset="0.6792" stopColor="#4B73FF" stopOpacity="0.173" />
                          <stop offset="0.6833" stopColor="#4B73FF" stopOpacity="0.1695" />
                          <stop offset="0.6917" stopColor="#4B73FF" stopOpacity="0.1495" />
                          <stop offset="0.7083" stopColor="#4B73FF" stopOpacity="0.1234" />
                          <stop offset="0.7333" stopColor="#4B73FF" stopOpacity="0.0892" />
                          <stop offset="0.7625" stopColor="#4B73FF" stopOpacity="0.0582" />
                          <stop offset="0.7958" stopColor="#4B73FF" stopOpacity="0.0339" />
                          <stop offset="0.8208" stopColor="#4B73FF" stopOpacity="0.0219" />
                          <stop offset="0.8917" stopColor="#4B73FF" stopOpacity="0.0053" />
                          <stop offset="1" stopColor="#4B73FF" stopOpacity="0" />
                        </radialGradient>
                        <radialGradient id="_r_6_-1" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(11.794 4.043) scale(31.745 27.791)">
                          <stop offset="0" stopColor="#FF66F4" stopOpacity="1" />
                          <stop offset="0.1958" stopColor="#FF66F4" stopOpacity="0.999" />
                          <stop offset="0.275" stopColor="#FF66F4" stopOpacity="0.9941" />
                          <stop offset="0.3333" stopColor="#FF66F4" stopOpacity="0.9809" />
                          <stop offset="0.3833" stopColor="#FF66F4" stopOpacity="0.9538" />
                          <stop offset="0.4" stopColor="#FF66F4" stopOpacity="0.9355" />
                          <stop offset="0.4208" stopColor="#FF66F4" stopOpacity="0.9023" />
                          <stop offset="0.4583" stopColor="#FF66F4" stopOpacity="0.8277" />
                          <stop offset="0.4833" stopColor="#FF66F4" stopOpacity="0.7688" />
                          <stop offset="0.4958" stopColor="#FF66F4" stopOpacity="0.7373" />
                          <stop offset="0.5042" stopColor="#FF66F4" stopOpacity="0.7105" />
                          <stop offset="0.5167" stopColor="#FF66F4" stopOpacity="0.6781" />
                          <stop offset="0.6125" stopColor="#FF66F4" stopOpacity="0.3744" />
                          <stop offset="0.65" stopColor="#FF66F4" stopOpacity="0.2677" />
                          <stop offset="0.6875" stopColor="#FF66F4" stopOpacity="0.1798" />
                          <stop offset="0.7083" stopColor="#FF66F4" stopOpacity="0.1395" />
                          <stop offset="0.725" stopColor="#FF66F4" stopOpacity="0.1132" />
                          <stop offset="0.75" stopColor="#FF66F4" stopOpacity="0.0798" />
                          <stop offset="0.7667" stopColor="#FF66F4" stopOpacity="0.0631" />
                          <stop offset="0.8" stopColor="#FF66F4" stopOpacity="0.0372" />
                          <stop offset="0.825" stopColor="#FF66F4" stopOpacity="0.0239" />
                          <stop offset="0.8542" stopColor="#FF66F4" stopOpacity="0.0137" />
                          <stop offset="0.9" stopColor="#FF66F4" stopOpacity="0.0054" />
                          <stop offset="1" stopColor="#FF66F4" stopOpacity="0" />
                        </radialGradient>
                        <radialGradient id="_r_6_-2" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(15.045 1.037) scale(27.376 25.845)">
                          <stop offset="0" stopColor="#FF0105" stopOpacity="0.9998" />
                          <stop offset="0.1375" stopColor="#FF0105" stopOpacity="0.9979" />
                          <stop offset="0.2125" stopColor="#FF0105" stopOpacity="0.9908" />
                          <stop offset="0.25" stopColor="#FF0105" stopOpacity="0.9818" />
                          <stop offset="0.2792" stopColor="#FF0105" stopOpacity="0.9704" />
                          <stop offset="0.325" stopColor="#FF0105" stopOpacity="0.9403" />
                          <stop offset="0.3625" stopColor="#FF0105" stopOpacity="0.8983" />
                          <stop offset="0.3792" stopColor="#FF0105" stopOpacity="0.8752" />
                          <stop offset="0.4" stopColor="#FF0105" stopOpacity="0.8412" />
                          <stop offset="0.4333" stopColor="#FF0105" stopOpacity="0.7749" />
                          <stop offset="0.4583" stopColor="#FF0105" stopOpacity="0.7175" />
                          <stop offset="0.4958" stopColor="#FF0105" stopOpacity="0.6192" />
                          <stop offset="0.6125" stopColor="#FF0105" stopOpacity="0.2858" />
                          <stop offset="0.6458" stopColor="#FF0105" stopOpacity="0.2082" />
                          <stop offset="0.6667" stopColor="#FF0105" stopOpacity="0.1668" />
                          <stop offset="0.6833" stopColor="#FF0105" stopOpacity="0.1375" />
                          <stop offset="0.7083" stopColor="#FF0105" stopOpacity="0.1015" />
                          <stop offset="0.7333" stopColor="#FF0105" stopOpacity="0.0732" />
                          <stop offset="0.7625" stopColor="#FF0105" stopOpacity="0.0478" />
                          <stop offset="0.7875" stopColor="#FF0105" stopOpacity="0.0325" />
                          <stop offset="0.8208" stopColor="#FF0105" stopOpacity="0.0184" />
                          <stop offset="0.8917" stopColor="#FF0105" stopOpacity="0.0047" />
                          <stop offset="1" stopColor="#FF0105" stopOpacity="0" />
                        </radialGradient>
                        <radialGradient id="_r_6_-3" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(12.071 4.039) scale(21.173 21.423)">
                          <stop offset="0" stopColor="#FE7B02" stopOpacity="0.9705" />
                          <stop offset="0.0667" stopColor="#FE7B02" stopOpacity="0.9615" />
                          <stop offset="0.1" stopColor="#FE7B02" stopOpacity="0.9503" />
                          <stop offset="0.1292" stopColor="#FE7B02" stopOpacity="0.9358" />
                          <stop offset="0.1833" stopColor="#FE7B02" stopOpacity="0.8954" />
                          <stop offset="0.2208" stopColor="#FE7B02" stopOpacity="0.8554" />
                          <stop offset="0.2417" stopColor="#FE7B02" stopOpacity="0.8281" />
                          <stop offset="0.2875" stopColor="#FE7B02" stopOpacity="0.7565" />
                          <stop offset="0.3417" stopColor="#FE7B02" stopOpacity="0.6529" />
                          <stop offset="0.3875" stopColor="#FE7B02" stopOpacity="0.5537" />
                          <stop offset="0.4667" stopColor="#FE7B02" stopOpacity="0.3745" />
                          <stop offset="0.5208" stopColor="#FE7B02" stopOpacity="0.2634" />
                          <stop offset="0.55" stopColor="#FE7B02" stopOpacity="0.2122" />
                          <stop offset="0.5833" stopColor="#FE7B02" stopOpacity="0.161" />
                          <stop offset="0.6167" stopColor="#FE7B02" stopOpacity="0.1184" />
                          <stop offset="0.6417" stopColor="#FE7B02" stopOpacity="0.0923" />
                          <stop offset="0.6708" stopColor="#FE7B02" stopOpacity="0.0673" />
                          <stop offset="0.7083" stopColor="#FE7B02" stopOpacity="0.0433" />
                          <stop offset="0.775" stopColor="#FE7B02" stopOpacity="0.0177" />
                          <stop offset="0.8583" stopColor="#FE7B02" stopOpacity="0.0047" />
                          <stop offset="1" stopColor="#FE7B02" stopOpacity="0" />
                        </radialGradient>
                      </defs>
                      <g clipPath="url(#_r_6_-heart)">
                        <rect x="0" y="0" width="23" height="24" fill="url(#_r_6_-0)" />
                        <rect x="0" y="0" width="23" height="24" fill="url(#_r_6_-1)" />
                        <rect x="0" y="0" width="23" height="24" fill="url(#_r_6_-2)" />
                        <rect x="0" y="0" width="23" height="24" fill="url(#_r_6_-3)" />
                      </g>
                    </svg>
                  </div>
                  <div className="w-full">
                    <div className="flex flex-col gap-8">
                      <h1 className="text-3xl font-medium">Log in</h1>
                      <div className="grid gap-4">
                        <div className="grid gap-4" aria-hidden="false">
                          <div className="relative">
                            <button className={"btn-primitive btn-chassis h-11 px-3.5 py-2.5 typestyle-control-lg [&\x5fsvg[\x64ata-default-size]]:\x73ize-[\x322px] rounded-full \x68as-[[\x64ata-button-content]>[\x64ata-circular-artwork]:\x66irst-child]:\x70l-[\x311px] \x68as-[[\x64ata-button-content]>[\x64ata-circular-artwork]:\x6cast-child,[\x64ata-button-content][\x64ata-spinner=\x61lone]]:\x70r-[\x311px] relative flex w-full gap-2 text-base font-medium"} style={{ color: "var(--fg-primary)", background: "transparent" }} type="button" data-button="" data-size="lg">
                              <span className="fx-layer fx-layer-fade fx-interaction fx-touch-hidden" style={{ zIndex: "-5", backgroundColor: "light-dark(oklch(0 0 0), oklch(1 0 0))", "--_resting": "0", "--_hover": "0.08", "--_pressed": "0.1", "--_dark-resting": "0", "--_dark-hover": "0.12", "--_dark-pressed": "0.16" } as CSSProperties} data-fx-layer="interaction" aria-hidden="true" />
                              <span className="fx-layer" style={{ zIndex: "-2", boxShadow: "inset 0 0 0 var(--border-default) light-dark(oklch(0 0 0 / 0.25), oklch(1 0 0 / 0.25))" }} data-fx-layer="rim" aria-hidden="true" />
                              <span className="btn-content justify-center gap-1.5" data-button-content="">
                                <span className={"absolute top-1/2 flex size-[18px] \x2dtranslate-y-1/\x32 left-3.5"}>
                                  <svg className="shrink-0 size-full" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" role="img" aria-label="Google">
                                    <path d="M12.545,10.239v3.821h5.445c-0.712,2.315-2.647,3.972-5.445,3.972c-3.332,0-6.033-2.701-6.033-6.032 s2.701-6.032,6.033-6.032c1.498,0,2.866,0.549,3.921,1.453l2.814-2.814C17.503,2.988,15.139,2,12.545,2 C7.021,2,2.543,6.477,2.543,12s4.478,10,10.002,10c8.396,0,10.249-7.85,9.426-11.748L12.545,10.239z" />
                                  </svg>
                                </span>
                                <span className="px-0.5" data-button-label="">Continue with Google</span>
                              </span>
                            </button>
                          </div>
                          <div className="relative">
                            <button className={"btn-primitive btn-chassis h-11 px-3.5 py-2.5 typestyle-control-lg [&\x5fsvg[\x64ata-default-size]]:\x73ize-[\x322px] rounded-full \x68as-[[\x64ata-button-content]>[\x64ata-circular-artwork]:\x66irst-child]:\x70l-[\x311px] \x68as-[[\x64ata-button-content]>[\x64ata-circular-artwork]:\x6cast-child,[\x64ata-button-content][\x64ata-spinner=\x61lone]]:\x70r-[\x311px] relative flex w-full gap-2 text-base font-medium"} style={{ color: "var(--fg-primary)", background: "transparent" }} type="button" data-button="" data-size="lg">
                              <span className="fx-layer fx-layer-fade fx-interaction fx-touch-hidden" style={{ zIndex: "-5", backgroundColor: "light-dark(oklch(0 0 0), oklch(1 0 0))", "--_resting": "0", "--_hover": "0.08", "--_pressed": "0.1", "--_dark-resting": "0", "--_dark-hover": "0.12", "--_dark-pressed": "0.16" } as CSSProperties} data-fx-layer="interaction" aria-hidden="true" />
                              <span className="fx-layer" style={{ zIndex: "-2", boxShadow: "inset 0 0 0 var(--border-default) light-dark(oklch(0 0 0 / 0.25), oklch(1 0 0 / 0.25))" }} data-fx-layer="rim" aria-hidden="true" />
                              <span className="btn-content justify-center gap-1.5" data-button-content="">
                                <span className={"absolute top-1/2 flex size-[18px] \x2dtranslate-y-1/\x32 left-3.5"}>
                                  <svg className="shrink-0 size-full" viewBox="0 0 98 96" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="GitHub" fill="currentColor">
                                    <path fillRule="evenodd" clipRule="evenodd" d="M48.854 0C21.839 0 0 22 0 49.217c0 21.756 13.993 40.172 33.405 46.69 2.427.49 3.316-1.059 3.316-2.362 0-1.141-.08-5.052-.08-9.127-13.59 2.934-16.42-5.867-16.42-5.867-2.184-5.704-5.42-7.17-5.42-7.17-4.448-3.015.324-3.015.324-3.015 4.934.326 7.523 5.052 7.523 5.052 4.367 7.496 11.404 5.378 14.235 4.074.404-3.178 1.699-5.378 3.074-6.6-10.839-1.141-22.243-5.378-22.243-24.283 0-5.378 1.94-9.778 5.014-13.2-.485-1.222-2.184-6.275.486-13.038 0 0 4.125-1.304 13.426 5.052a46.97 46.97 0 0 1 12.214-1.63c4.125 0 8.33.571 12.213 1.63 9.302-6.356 13.427-5.052 13.427-5.052 2.67 6.763.97 11.816.485 13.038 3.155 3.422 5.015 7.822 5.015 13.2 0 18.905-11.404 23.06-22.324 24.283 1.78 1.548 3.316 4.481 3.316 9.126 0 6.6-.08 11.897-.08 13.526 0 1.304.89 2.853 3.316 2.364 19.412-6.52 33.405-24.935 33.405-46.691C97.707 22 75.788 0 48.854 0z" fill="currentcolor" />
                                  </svg>
                                </span>
                                <span className="px-0.5" data-button-label="">Continue with GitHub</span>
                              </span>
                            </button>
                          </div>
                          <div className="relative">
                            <button className={"btn-primitive btn-chassis h-11 px-3.5 py-2.5 typestyle-control-lg [&\x5fsvg[\x64ata-default-size]]:\x73ize-[\x322px] rounded-full \x68as-[[\x64ata-button-content]>[\x64ata-circular-artwork]:\x66irst-child]:\x70l-[\x311px] \x68as-[[\x64ata-button-content]>[\x64ata-circular-artwork]:\x6cast-child,[\x64ata-button-content][\x64ata-spinner=\x61lone]]:\x70r-[\x311px] relative flex w-full gap-2 text-base font-medium"} style={{ color: "var(--fg-primary)", background: "transparent" }} type="button" data-button="" data-size="lg">
                              <span className="fx-layer fx-layer-fade fx-interaction fx-touch-hidden" style={{ zIndex: "-5", backgroundColor: "light-dark(oklch(0 0 0), oklch(1 0 0))", "--_resting": "0", "--_hover": "0.08", "--_pressed": "0.1", "--_dark-resting": "0", "--_dark-hover": "0.12", "--_dark-pressed": "0.16" } as CSSProperties} data-fx-layer="interaction" aria-hidden="true" />
                              <span className="fx-layer" style={{ zIndex: "-2", boxShadow: "inset 0 0 0 var(--border-default) light-dark(oklch(0 0 0 / 0.25), oklch(1 0 0 / 0.25))" }} data-fx-layer="rim" aria-hidden="true" />
                              <span className="btn-content justify-center gap-1.5" data-button-content="">
                                <span className={"absolute top-1/2 flex size-[18px] \x2dtranslate-y-1/\x32 left-3.5"}>
                                  <svg className={"shrink-0 size-full \x2dtranslate-y-0.\x35"} width="800px" height="800px" viewBox="-56.24 0 608.728 608.728" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Apple" fill="currentColor">
                                    <path d="M273.81 52.973C313.806.257 369.41 0 369.41 0s8.271 49.562-31.463 97.306c-42.426 50.98-90.649 42.638-90.649 42.638s-9.055-40.094 26.512-86.971zM252.385 174.662c20.576 0 58.764-28.284 108.471-28.284 85.562 0 119.222 60.883 119.222 60.883s-65.833 33.659-65.833 115.331c0 92.133 82.01 123.885 82.01 123.885s-57.328 161.357-134.762 161.357c-35.565 0-63.215-23.967-100.688-23.967-38.188 0-76.084 24.861-100.766 24.861C89.33 608.73 0 455.666 0 332.628c0-121.052 75.612-184.554 146.533-184.554 46.105 0 81.883 26.588 105.852 26.588z" fill="currentColor" />
                                  </svg>
                                </span>
                                <span className="px-0.5" data-button-label="">Continue with Apple</span>
                              </span>
                            </button>
                          </div>
                          <div className="relative">
                            <div className="absolute inset-0 flex items-center">
                              <span className={"h-[var(--border-default)] w-full \x62g-gradient-to-r \x66rom-transparent \x76ia-[\x76ar(\x2d-border-translucent)] \x74o-transparent"} />
                            </div>
                            <div className="relative flex justify-center text-xs uppercase">
                              <span className={"\x62g-base-pulse text-tertiary-pulse px-2"}>Or</span>
                            </div>
                          </div>
                        </div>
                        <form>
                          <div className="grid gap-4">
                            <div className="grid">
                              <label className="select-none text-primary-pulse mb-1 text-base font-medium" htmlFor="email">Email</label>
                              <div className="group/field flex w-full flex-col gap-0" data-orientation="vertical">
                                <div className="relative">
                                  <input className={"input-field typestyle-field-sm max-md:typestyle-field-base text-primary-pulse w-full \x6futline-hidden \x70laceholder:\x74ext-tertiary-pulse \x64isabled:\x63ursor-not-allowed disabled:opacity-50 \x66ile:\x74ext-primary-pulse \x66ile:\x62order-0 \x66ile:\x62g-transparent \x66ile:\x74ext-sm \x66ile:\x66ont-medium h-11 rounded-full \x62g-[\x76ar(\x2d-glow-neutral-hover)] bg-none px-4 text-base"} id="email" spellCheck="false" placeholder="Email" autoCapitalize="none" autoComplete="email" autoCorrect="off" aria-describedby="_r_8_-form-item-description" type="email" defaultValue="" name="email" />
                                </div>
                              </div>
                            </div>
                            <div className="flex flex-col gap-3">
                              <div className="relative flex items-center">
                                <div className={"\x66lex-grow"}>
                                  <button className={"btn-primitive btn-chassis relative inline-flex h-11 px-3.5 py-2.5 typestyle-control-lg [&\x5fsvg[\x64ata-default-size]]:\x73ize-[\x322px] rounded-full \x68as-[[\x64ata-button-content]>[\x64ata-circular-artwork]:\x66irst-child]:\x70l-[\x311px] \x68as-[[\x64ata-button-content]>[\x64ata-circular-artwork]:\x6cast-child,[\x64ata-button-content][\x64ata-spinner=\x61lone]]:\x70r-[\x311px] w-full text-base font-medium"} style={{ color: "var(--fg-inverse)", background: "var(--bg-inverse)" }} type="submit" data-button="" data-size="lg">
                                    <span className="fx-layer fx-layer-fade fx-hide-on-press" style={{ zIndex: "-6", boxShadow: "0 2px 2px -1px light-dark(rgb(from oklch(from var(--bg-inverse) 0.2 calc(c * 1.2) h / 0.12) clamp(0, r, 255) clamp(0, g, 255) clamp(0, b, 255)), rgb(from oklch(from var(--bg-inverse) 0.2 calc(c * 1.2) h / 0.12) clamp(0, r, 255) clamp(0, g, 255) clamp(0, b, 255))), 0 4px 4px -2px light-dark(rgb(from oklch(from var(--bg-inverse) 0.2 calc(c * 1.2) h / 0.12) clamp(0, r, 255) clamp(0, g, 255) clamp(0, b, 255)), rgb(from oklch(from var(--bg-inverse) 0.2 calc(c * 1.2) h / 0.12) clamp(0, r, 255) clamp(0, g, 255) clamp(0, b, 255)))" }} data-fx-layer="drop-shadow" aria-hidden="true" />
                                    <span className="fx-layer fx-layer-fade fx-interaction fx-touch-hidden" style={{ zIndex: "-5", backgroundColor: "light-dark(oklch(1 0 0), oklch(0 0 0))", "--_resting": "0", "--_hover": "0.08", "--_pressed": "0.12", "--_dark-resting": "0", "--_dark-hover": "0.08", "--_dark-pressed": "0.12" } as CSSProperties} data-fx-layer="interaction" aria-hidden="true" />
                                    <span className="fx-layer fx-layer-fade fx-hide-on-press" style={{ zIndex: "-4", boxShadow: "inset 0 1px 0 0px light-dark(rgb(from oklch(from var(--bg-inverse) 0.98 0.01 h / 0.24) clamp(0, r, 255) clamp(0, g, 255) clamp(0, b, 255)), transparent), inset 0 -1px 0 0px light-dark(rgb(from oklch(from var(--bg-inverse) 0.98 0.01 h / 1) clamp(0, r, 255) clamp(0, g, 255) clamp(0, b, 255)), transparent), inset 0 0.5px 0 0px light-dark(transparent, rgb(from oklch(from var(--bg-inverse) 0.98 0.01 h / 1) clamp(0, r, 255) clamp(0, g, 255) clamp(0, b, 255))), inset 0 -0.5px 0 0px light-dark(transparent, rgb(from oklch(from var(--bg-inverse) 0.98 0.01 h / 1) clamp(0, r, 255) clamp(0, g, 255) clamp(0, b, 255)))" }} data-fx-layer="spotlights" aria-hidden="true" />
                                    <span className="fx-layer" style={{ zIndex: "-3", backgroundImage: "linear-gradient(light-dark(transparent, transparent), light-dark(oklch(0 0 0 / 0.88), oklch(0 0 0 / 0.08)))" } as CSSProperties} data-fx-layer="dome-overlay" aria-hidden="true" />
                                    <span className="fx-layer fx-hide-on-disable" style={{ zIndex: "-2", boxShadow: "inset 0 0 0 var(--border-default) light-dark(black, white)" }} data-fx-layer="rim" aria-hidden="true" />
                                    <span className="fx-layer fx-layer-fade fx-hide-on-press" style={{ zIndex: "-1", boxShadow: "light-dark(oklch(1 0 0 / 0.08), oklch(1 0 0 / 0)) 0px 0.5px 0px 0px inset, light-dark(oklch(0 0 0 / 0.16), oklch(0 0 0 / 0)) 0px -0.5px 0px 0px inset" }} data-fx-layer="secondary-spotlights" aria-hidden="true" />
                                    <span className="btn-content justify-center gap-1.5" data-button-content="">
                                      <span className="px-0.5" data-button-label="">Continue</span>
                                    </span>
                                  </button>
                                </div>
                              </div>
                              <div className="text-center text-base font-normal">
                                <span className="text-tertiary-pulse text-sm">Don't have an account? <a className="text-primary-pulse text-sm underline" href="/signup?redirect=%2Fauth-bridge%3Fproject_id%3Dlovp_0g02tbe25d90fs9tbtgam9c9xy%26return_url%3Dhttps%253A%252F%252Fpreview--rideguard-companion.lovable.app%252Fcondition">Create your account</a></span>
                              </div>
                              <div className={"h-[var(--border-default)] w-full \x62g-[\x76ar(\x2d-border-translucent)]"} />
                              <div className="text-tertiary-pulse flex items-center justify-center gap-1.5 text-sm">
                                <svg className="shrink-0 size-3.5" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" aria-hidden="true" data-default-size="">
                                  <path d="M18.25 12C18.25 10.7574 17.2426 9.75 16 9.75H8C6.75736 9.75 5.75 10.7574 5.75 12V18C5.75 19.2426 6.75736 20.25 8 20.25H16C17.2426 20.25 18.25 19.2426 18.25 18V12ZM11.25 17V13C11.25 12.5858 11.5858 12.25 12 12.25C12.4142 12.25 12.75 12.5858 12.75 13V17C12.75 17.4142 12.4142 17.75 12 17.75C11.5858 17.75 11.25 17.4142 11.25 17ZM15.25 6C15.25 4.20507 13.7949 2.75 12 2.75C10.2051 2.75 8.75 4.20507 8.75 6V8.25H15.25V6ZM16.75 8.32422C18.4618 8.67161 19.75 10.1857 19.75 12V18C19.75 20.0711 18.0711 21.75 16 21.75H8C5.92893 21.75 4.25 20.0711 4.25 18V12C4.25 10.1857 5.53824 8.67161 7.25 8.32422V6C7.25 3.37665 9.37665 1.25 12 1.25C14.6234 1.25 16.75 3.37665 16.75 6V8.32422Z" fill="currentColor" />
                                </svg>
                                <span>SSO available on <a className={"text-primary-pulse \x75nderline-offset-2 \x68over:\x75nderline"} href="/pricing?feature=BIZ_SSO">Business and Enterprise</a> plans</span>
                              </div>
                            </div>
                          </div>
                        </form>
                      </div>
                    </div>
                  </div>
                </main>
              </div>
              <div className={"sticky top-0 hidden h-full p-4 \x6cg:\x62lock"}>
                <div className="rounded-3 relative h-full w-full overflow-hidden" style={{ contain: "paint" } as CSSProperties}>
                  <div className={"pointer-events-none absolute inset-0 \x62lur-[\x310px]"}>
                    <div className="absolute max-w-none" style={{ top: "calc(50vh - 75vw)", width: "200vw", left: "50%", transform: "translateX(-50%)", aspectRatio: "0.991736 / 1" }} data-site-import-responsive="104">
                      <div className="background-artwork absolute inset-0" style={{ "--artwork-origin": "50% 66%" } as CSSProperties} data-artwork="pulse">
                        <div className="background-artwork-layer absolute inset-0" data-layer="halo">
                          <svg className="absolute inset-0 size-full" aria-hidden="true" viewBox="0 0 1200 1210">
                            <g transform="translate(600 834.7) scale(1.014 1)">
                              <radialGradient id="_r_c_-0-lobe">
                                <stop offset="0.592" stopColor="#417fff" stopOpacity="1" />
                                <stop offset="0.626" stopColor="#417fff" stopOpacity="0.98" />
                                <stop offset="0.66" stopColor="#417fff" stopOpacity="0.926" />
                                <stop offset="0.694" stopColor="#417fff" stopOpacity="0.844" />
                                <stop offset="0.728" stopColor="#417fff" stopOpacity="0.741" />
                                <stop offset="0.762" stopColor="#417fff" stopOpacity="0.624" />
                                <stop offset="0.796" stopColor="#417fff" stopOpacity="0.5" />
                                <stop offset="0.83" stopColor="#417fff" stopOpacity="0.376" />
                                <stop offset="0.864" stopColor="#417fff" stopOpacity="0.259" />
                                <stop offset="0.898" stopColor="#417fff" stopOpacity="0.156" />
                                <stop offset="0.932" stopColor="#417fff" stopOpacity="0.074" />
                                <stop offset="0.966" stopColor="#417fff" stopOpacity="0.02" />
                                <stop offset="1" stopColor="#417fff" stopOpacity="0" />
                              </radialGradient>
                              <linearGradient id="_r_c_-0-x">
                                <stop offset="0" stopColor="#417fff" stopOpacity="0" />
                                <stop offset="0.018" stopColor="#417fff" stopOpacity="0.02" />
                                <stop offset="0.036" stopColor="#417fff" stopOpacity="0.074" />
                                <stop offset="0.054" stopColor="#417fff" stopOpacity="0.156" />
                                <stop offset="0.071" stopColor="#417fff" stopOpacity="0.259" />
                                <stop offset="0.089" stopColor="#417fff" stopOpacity="0.376" />
                                <stop offset="0.107" stopColor="#417fff" stopOpacity="0.5" />
                                <stop offset="0.125" stopColor="#417fff" stopOpacity="0.624" />
                                <stop offset="0.143" stopColor="#417fff" stopOpacity="0.741" />
                                <stop offset="0.161" stopColor="#417fff" stopOpacity="0.844" />
                                <stop offset="0.179" stopColor="#417fff" stopOpacity="0.926" />
                                <stop offset="0.196" stopColor="#417fff" stopOpacity="0.98" />
                                <stop offset="0.214" stopColor="#417fff" stopOpacity="1" />
                                <stop offset="0.786" stopColor="#417fff" stopOpacity="1" />
                                <stop offset="0.804" stopColor="#417fff" stopOpacity="0.98" />
                                <stop offset="0.821" stopColor="#417fff" stopOpacity="0.926" />
                                <stop offset="0.839" stopColor="#417fff" stopOpacity="0.844" />
                                <stop offset="0.857" stopColor="#417fff" stopOpacity="0.741" />
                                <stop offset="0.875" stopColor="#417fff" stopOpacity="0.624" />
                                <stop offset="0.893" stopColor="#417fff" stopOpacity="0.5" />
                                <stop offset="0.911" stopColor="#417fff" stopOpacity="0.376" />
                                <stop offset="0.929" stopColor="#417fff" stopOpacity="0.259" />
                                <stop offset="0.946" stopColor="#417fff" stopOpacity="0.156" />
                                <stop offset="0.964" stopColor="#417fff" stopOpacity="0.074" />
                                <stop offset="0.982" stopColor="#417fff" stopOpacity="0.02" />
                                <stop offset="1" stopColor="#417fff" stopOpacity="0" />
                              </linearGradient>
                              <linearGradient id="_r_c_-0-y" x2="0" y2="1">
                                <stop offset="0" stopColor="#fff" stopOpacity="0" />
                                <stop offset="0.018" stopColor="#fff" stopOpacity="0.02" />
                                <stop offset="0.036" stopColor="#fff" stopOpacity="0.074" />
                                <stop offset="0.054" stopColor="#fff" stopOpacity="0.156" />
                                <stop offset="0.071" stopColor="#fff" stopOpacity="0.259" />
                                <stop offset="0.089" stopColor="#fff" stopOpacity="0.376" />
                                <stop offset="0.107" stopColor="#fff" stopOpacity="0.5" />
                                <stop offset="0.125" stopColor="#fff" stopOpacity="0.624" />
                                <stop offset="0.143" stopColor="#fff" stopOpacity="0.741" />
                                <stop offset="0.161" stopColor="#fff" stopOpacity="0.844" />
                                <stop offset="0.179" stopColor="#fff" stopOpacity="0.926" />
                                <stop offset="0.196" stopColor="#fff" stopOpacity="0.98" />
                                <stop offset="0.214" stopColor="#fff" stopOpacity="1" />
                                <stop offset="0.786" stopColor="#fff" stopOpacity="1" />
                                <stop offset="0.804" stopColor="#fff" stopOpacity="0.98" />
                                <stop offset="0.821" stopColor="#fff" stopOpacity="0.926" />
                                <stop offset="0.839" stopColor="#fff" stopOpacity="0.844" />
                                <stop offset="0.857" stopColor="#fff" stopOpacity="0.741" />
                                <stop offset="0.875" stopColor="#fff" stopOpacity="0.624" />
                                <stop offset="0.893" stopColor="#fff" stopOpacity="0.5" />
                                <stop offset="0.911" stopColor="#fff" stopOpacity="0.376" />
                                <stop offset="0.929" stopColor="#fff" stopOpacity="0.259" />
                                <stop offset="0.946" stopColor="#fff" stopOpacity="0.156" />
                                <stop offset="0.964" stopColor="#fff" stopOpacity="0.074" />
                                <stop offset="0.982" stopColor="#fff" stopOpacity="0.02" />
                                <stop offset="1" stopColor="#fff" stopOpacity="0" />
                              </linearGradient>
                              <mask style={{ maskType: "alpha" } as CSSProperties} id="_r_c_-0-mask" maskUnits="userSpaceOnUse" x="-313.1" y="-313.1" width="626.2" height="626.2">
                                <rect x="-313.1" y="-313.1" width="626.2" height="626.2" fill="url(#_r_c_-0-y)" />
                              </mask>
                              <circle cx="-229" cy="-226.9" r="329" fill="url(#_r_c_-0-lobe)" />
                              <circle cx="229" cy="-226.9" r="329" fill="url(#_r_c_-0-lobe)" />
                              <g transform="translate(0 43.8) scale(1 0.852) rotate(45)">
                                <rect x="-313.1" y="-313.1" width="626.2" height="626.2" fill="url(#_r_c_-0-x)" mask="url(#_r_c_-0-mask)" />
                              </g>
                            </g>
                            <g transform="translate(600 790.8) scale(1.02 1)">
                              <radialGradient id="_r_c_-1-lobe">
                                <stop offset="0.701" stopColor="#ff85e5" stopOpacity="0.989" />
                                <stop offset="0.726" stopColor="#ff85e5" stopOpacity="0.97" />
                                <stop offset="0.751" stopColor="#ff85e5" stopOpacity="0.916" />
                                <stop offset="0.776" stopColor="#ff85e5" stopOpacity="0.834" />
                                <stop offset="0.801" stopColor="#ff85e5" stopOpacity="0.733" />
                                <stop offset="0.826" stopColor="#ff85e5" stopOpacity="0.617" />
                                <stop offset="0.851" stopColor="#ff85e5" stopOpacity="0.495" />
                                <stop offset="0.876" stopColor="#ff85e5" stopOpacity="0.372" />
                                <stop offset="0.9" stopColor="#ff85e5" stopOpacity="0.256" />
                                <stop offset="0.925" stopColor="#ff85e5" stopOpacity="0.155" />
                                <stop offset="0.95" stopColor="#ff85e5" stopOpacity="0.073" />
                                <stop offset="0.975" stopColor="#ff85e5" stopOpacity="0.019" />
                                <stop offset="1" stopColor="#ff85e5" stopOpacity="0" />
                              </radialGradient>
                              <linearGradient id="_r_c_-1-x">
                                <stop offset="0" stopColor="#ff85e5" stopOpacity="0" />
                                <stop offset="0.011" stopColor="#ff85e5" stopOpacity="0.019" />
                                <stop offset="0.023" stopColor="#ff85e5" stopOpacity="0.073" />
                                <stop offset="0.034" stopColor="#ff85e5" stopOpacity="0.155" />
                                <stop offset="0.045" stopColor="#ff85e5" stopOpacity="0.256" />
                                <stop offset="0.056" stopColor="#ff85e5" stopOpacity="0.372" />
                                <stop offset="0.068" stopColor="#ff85e5" stopOpacity="0.495" />
                                <stop offset="0.079" stopColor="#ff85e5" stopOpacity="0.617" />
                                <stop offset="0.09" stopColor="#ff85e5" stopOpacity="0.733" />
                                <stop offset="0.102" stopColor="#ff85e5" stopOpacity="0.834" />
                                <stop offset="0.113" stopColor="#ff85e5" stopOpacity="0.916" />
                                <stop offset="0.124" stopColor="#ff85e5" stopOpacity="0.97" />
                                <stop offset="0.135" stopColor="#ff85e5" stopOpacity="0.989" />
                                <stop offset="0.865" stopColor="#ff85e5" stopOpacity="0.989" />
                                <stop offset="0.876" stopColor="#ff85e5" stopOpacity="0.97" />
                                <stop offset="0.887" stopColor="#ff85e5" stopOpacity="0.916" />
                                <stop offset="0.898" stopColor="#ff85e5" stopOpacity="0.834" />
                                <stop offset="0.91" stopColor="#ff85e5" stopOpacity="0.733" />
                                <stop offset="0.921" stopColor="#ff85e5" stopOpacity="0.617" />
                                <stop offset="0.932" stopColor="#ff85e5" stopOpacity="0.495" />
                                <stop offset="0.944" stopColor="#ff85e5" stopOpacity="0.372" />
                                <stop offset="0.955" stopColor="#ff85e5" stopOpacity="0.256" />
                                <stop offset="0.966" stopColor="#ff85e5" stopOpacity="0.155" />
                                <stop offset="0.977" stopColor="#ff85e5" stopOpacity="0.073" />
                                <stop offset="0.989" stopColor="#ff85e5" stopOpacity="0.019" />
                                <stop offset="1" stopColor="#ff85e5" stopOpacity="0" />
                              </linearGradient>
                              <linearGradient id="_r_c_-1-y" x2="0" y2="1">
                                <stop offset="0" stopColor="#fff" stopOpacity="0" />
                                <stop offset="0.011" stopColor="#fff" stopOpacity="0.02" />
                                <stop offset="0.023" stopColor="#fff" stopOpacity="0.074" />
                                <stop offset="0.034" stopColor="#fff" stopOpacity="0.156" />
                                <stop offset="0.045" stopColor="#fff" stopOpacity="0.259" />
                                <stop offset="0.056" stopColor="#fff" stopOpacity="0.376" />
                                <stop offset="0.068" stopColor="#fff" stopOpacity="0.5" />
                                <stop offset="0.079" stopColor="#fff" stopOpacity="0.624" />
                                <stop offset="0.09" stopColor="#fff" stopOpacity="0.741" />
                                <stop offset="0.102" stopColor="#fff" stopOpacity="0.844" />
                                <stop offset="0.113" stopColor="#fff" stopOpacity="0.926" />
                                <stop offset="0.124" stopColor="#fff" stopOpacity="0.98" />
                                <stop offset="0.135" stopColor="#fff" stopOpacity="1" />
                                <stop offset="0.865" stopColor="#fff" stopOpacity="1" />
                                <stop offset="0.876" stopColor="#fff" stopOpacity="0.98" />
                                <stop offset="0.887" stopColor="#fff" stopOpacity="0.926" />
                                <stop offset="0.898" stopColor="#fff" stopOpacity="0.844" />
                                <stop offset="0.91" stopColor="#fff" stopOpacity="0.741" />
                                <stop offset="0.921" stopColor="#fff" stopOpacity="0.624" />
                                <stop offset="0.932" stopColor="#fff" stopOpacity="0.5" />
                                <stop offset="0.944" stopColor="#fff" stopOpacity="0.376" />
                                <stop offset="0.955" stopColor="#fff" stopOpacity="0.259" />
                                <stop offset="0.966" stopColor="#fff" stopOpacity="0.156" />
                                <stop offset="0.977" stopColor="#fff" stopOpacity="0.074" />
                                <stop offset="0.989" stopColor="#fff" stopOpacity="0.02" />
                                <stop offset="1" stopColor="#fff" stopOpacity="0" />
                              </linearGradient>
                              <mask style={{ maskType: "alpha" } as CSSProperties} id="_r_c_-1-mask" maskUnits="userSpaceOnUse" x="-270.40000000000003" y="-270.40000000000003" width="540.8000000000001" height="540.8000000000001">
                                <rect x="-270.40000000000003" y="-270.40000000000003" width="540.8000000000001" height="540.8000000000001" fill="url(#_r_c_-1-y)" />
                              </mask>
                              <circle cx="-195.4" cy="-166.1" r="245.2" fill="url(#_r_c_-1-lobe)" />
                              <circle cx="195.4" cy="-166.1" r="245.2" fill="url(#_r_c_-1-lobe)" />
                              <g transform="translate(0 7.1) scale(1 0.962) rotate(45)">
                                <rect x="-270.40000000000003" y="-270.40000000000003" width="540.8000000000001" height="540.8000000000001" fill="url(#_r_c_-1-x)" mask="url(#_r_c_-1-mask)" />
                              </g>
                            </g>
                          </svg>
                        </div>
                        <div className="background-artwork-layer absolute inset-0" data-layer="core">
                          <svg className="absolute inset-0 size-full" aria-hidden="true" viewBox="0 0 1200 1210">
                            <g transform="translate(600 821.2) scale(1.038 1)">
                              <radialGradient id="_r_d_-0-lobe">
                                <stop offset="0.491" stopColor="#fe1766" stopOpacity="1" />
                                <stop offset="0.534" stopColor="#fe1766" stopOpacity="0.98" />
                                <stop offset="0.576" stopColor="#fe1766" stopOpacity="0.926" />
                                <stop offset="0.618" stopColor="#fe1766" stopOpacity="0.844" />
                                <stop offset="0.661" stopColor="#fe1766" stopOpacity="0.741" />
                                <stop offset="0.703" stopColor="#fe1766" stopOpacity="0.624" />
                                <stop offset="0.746" stopColor="#fe1766" stopOpacity="0.5" />
                                <stop offset="0.788" stopColor="#fe1766" stopOpacity="0.376" />
                                <stop offset="0.83" stopColor="#fe1766" stopOpacity="0.259" />
                                <stop offset="0.873" stopColor="#fe1766" stopOpacity="0.156" />
                                <stop offset="0.915" stopColor="#fe1766" stopOpacity="0.074" />
                                <stop offset="0.958" stopColor="#fe1766" stopOpacity="0.02" />
                                <stop offset="1" stopColor="#fe1766" stopOpacity="0" />
                              </radialGradient>
                              <linearGradient id="_r_d_-0-x">
                                <stop offset="0" stopColor="#fe1766" stopOpacity="0" />
                                <stop offset="0.022" stopColor="#fe1766" stopOpacity="0.02" />
                                <stop offset="0.044" stopColor="#fe1766" stopOpacity="0.074" />
                                <stop offset="0.066" stopColor="#fe1766" stopOpacity="0.156" />
                                <stop offset="0.088" stopColor="#fe1766" stopOpacity="0.259" />
                                <stop offset="0.111" stopColor="#fe1766" stopOpacity="0.376" />
                                <stop offset="0.133" stopColor="#fe1766" stopOpacity="0.5" />
                                <stop offset="0.155" stopColor="#fe1766" stopOpacity="0.624" />
                                <stop offset="0.177" stopColor="#fe1766" stopOpacity="0.741" />
                                <stop offset="0.199" stopColor="#fe1766" stopOpacity="0.844" />
                                <stop offset="0.221" stopColor="#fe1766" stopOpacity="0.926" />
                                <stop offset="0.243" stopColor="#fe1766" stopOpacity="0.98" />
                                <stop offset="0.265" stopColor="#fe1766" stopOpacity="1" />
                                <stop offset="0.735" stopColor="#fe1766" stopOpacity="1" />
                                <stop offset="0.757" stopColor="#fe1766" stopOpacity="0.98" />
                                <stop offset="0.779" stopColor="#fe1766" stopOpacity="0.926" />
                                <stop offset="0.801" stopColor="#fe1766" stopOpacity="0.844" />
                                <stop offset="0.823" stopColor="#fe1766" stopOpacity="0.741" />
                                <stop offset="0.845" stopColor="#fe1766" stopOpacity="0.624" />
                                <stop offset="0.867" stopColor="#fe1766" stopOpacity="0.5" />
                                <stop offset="0.889" stopColor="#fe1766" stopOpacity="0.376" />
                                <stop offset="0.912" stopColor="#fe1766" stopOpacity="0.259" />
                                <stop offset="0.934" stopColor="#fe1766" stopOpacity="0.156" />
                                <stop offset="0.956" stopColor="#fe1766" stopOpacity="0.074" />
                                <stop offset="0.978" stopColor="#fe1766" stopOpacity="0.02" />
                                <stop offset="1" stopColor="#fe1766" stopOpacity="0" />
                              </linearGradient>
                              <linearGradient id="_r_d_-0-y" x2="0" y2="1">
                                <stop offset="0" stopColor="#fff" stopOpacity="0" />
                                <stop offset="0.022" stopColor="#fff" stopOpacity="0.02" />
                                <stop offset="0.044" stopColor="#fff" stopOpacity="0.074" />
                                <stop offset="0.066" stopColor="#fff" stopOpacity="0.156" />
                                <stop offset="0.088" stopColor="#fff" stopOpacity="0.259" />
                                <stop offset="0.111" stopColor="#fff" stopOpacity="0.376" />
                                <stop offset="0.133" stopColor="#fff" stopOpacity="0.5" />
                                <stop offset="0.155" stopColor="#fff" stopOpacity="0.624" />
                                <stop offset="0.177" stopColor="#fff" stopOpacity="0.741" />
                                <stop offset="0.199" stopColor="#fff" stopOpacity="0.844" />
                                <stop offset="0.221" stopColor="#fff" stopOpacity="0.926" />
                                <stop offset="0.243" stopColor="#fff" stopOpacity="0.98" />
                                <stop offset="0.265" stopColor="#fff" stopOpacity="1" />
                                <stop offset="0.735" stopColor="#fff" stopOpacity="1" />
                                <stop offset="0.757" stopColor="#fff" stopOpacity="0.98" />
                                <stop offset="0.779" stopColor="#fff" stopOpacity="0.926" />
                                <stop offset="0.801" stopColor="#fff" stopOpacity="0.844" />
                                <stop offset="0.823" stopColor="#fff" stopOpacity="0.741" />
                                <stop offset="0.845" stopColor="#fff" stopOpacity="0.624" />
                                <stop offset="0.867" stopColor="#fff" stopOpacity="0.5" />
                                <stop offset="0.889" stopColor="#fff" stopOpacity="0.376" />
                                <stop offset="0.912" stopColor="#fff" stopOpacity="0.259" />
                                <stop offset="0.934" stopColor="#fff" stopOpacity="0.156" />
                                <stop offset="0.956" stopColor="#fff" stopOpacity="0.074" />
                                <stop offset="0.978" stopColor="#fff" stopOpacity="0.02" />
                                <stop offset="1" stopColor="#fff" stopOpacity="0" />
                              </linearGradient>
                              <mask style={{ maskType: "alpha" } as CSSProperties} id="_r_d_-0-mask" maskUnits="userSpaceOnUse" x="-219.60000000000002" y="-219.60000000000002" width="439.20000000000005" height="439.20000000000005">
                                <rect x="-219.60000000000002" y="-219.60000000000002" width="439.20000000000005" height="439.20000000000005" fill="url(#_r_d_-0-y)" />
                              </mask>
                              <circle cx="-151.4" cy="-148" r="229.2" fill="url(#_r_d_-0-lobe)" />
                              <circle cx="151.4" cy="-148" r="229.2" fill="url(#_r_d_-0-lobe)" />
                              <g transform="translate(0 43.9) scale(1 0.73) rotate(45)">
                                <rect x="-219.60000000000002" y="-219.60000000000002" width="439.20000000000005" height="439.20000000000005" fill="url(#_r_d_-0-x)" mask="url(#_r_d_-0-mask)" />
                              </g>
                            </g>
                            <g transform="translate(600 799.6) scale(1.085 1)">
                              <radialGradient id="_r_d_-1-lobe">
                                <stop offset="0.358" stopColor="#ff6e1d" stopOpacity="0.998" />
                                <stop offset="0.412" stopColor="#ff6e1d" stopOpacity="0.978" />
                                <stop offset="0.465" stopColor="#ff6e1d" stopOpacity="0.924" />
                                <stop offset="0.519" stopColor="#ff6e1d" stopOpacity="0.842" />
                                <stop offset="0.572" stopColor="#ff6e1d" stopOpacity="0.739" />
                                <stop offset="0.626" stopColor="#ff6e1d" stopOpacity="0.623" />
                                <stop offset="0.679" stopColor="#ff6e1d" stopOpacity="0.499" />
                                <stop offset="0.733" stopColor="#ff6e1d" stopOpacity="0.375" />
                                <stop offset="0.786" stopColor="#ff6e1d" stopOpacity="0.259" />
                                <stop offset="0.84" stopColor="#ff6e1d" stopOpacity="0.156" />
                                <stop offset="0.893" stopColor="#ff6e1d" stopOpacity="0.074" />
                                <stop offset="0.947" stopColor="#ff6e1d" stopOpacity="0.02" />
                                <stop offset="1" stopColor="#ff6e1d" stopOpacity="0" />
                              </radialGradient>
                              <linearGradient id="_r_d_-1-x">
                                <stop offset="0" stopColor="#ff6e1d" stopOpacity="0" />
                                <stop offset="0.027" stopColor="#ff6e1d" stopOpacity="0.02" />
                                <stop offset="0.053" stopColor="#ff6e1d" stopOpacity="0.074" />
                                <stop offset="0.08" stopColor="#ff6e1d" stopOpacity="0.156" />
                                <stop offset="0.107" stopColor="#ff6e1d" stopOpacity="0.259" />
                                <stop offset="0.133" stopColor="#ff6e1d" stopOpacity="0.375" />
                                <stop offset="0.16" stopColor="#ff6e1d" stopOpacity="0.499" />
                                <stop offset="0.187" stopColor="#ff6e1d" stopOpacity="0.623" />
                                <stop offset="0.213" stopColor="#ff6e1d" stopOpacity="0.739" />
                                <stop offset="0.24" stopColor="#ff6e1d" stopOpacity="0.842" />
                                <stop offset="0.267" stopColor="#ff6e1d" stopOpacity="0.924" />
                                <stop offset="0.293" stopColor="#ff6e1d" stopOpacity="0.978" />
                                <stop offset="0.32" stopColor="#ff6e1d" stopOpacity="0.998" />
                                <stop offset="0.68" stopColor="#ff6e1d" stopOpacity="0.998" />
                                <stop offset="0.707" stopColor="#ff6e1d" stopOpacity="0.978" />
                                <stop offset="0.733" stopColor="#ff6e1d" stopOpacity="0.924" />
                                <stop offset="0.76" stopColor="#ff6e1d" stopOpacity="0.842" />
                                <stop offset="0.787" stopColor="#ff6e1d" stopOpacity="0.739" />
                                <stop offset="0.813" stopColor="#ff6e1d" stopOpacity="0.623" />
                                <stop offset="0.84" stopColor="#ff6e1d" stopOpacity="0.499" />
                                <stop offset="0.867" stopColor="#ff6e1d" stopOpacity="0.375" />
                                <stop offset="0.893" stopColor="#ff6e1d" stopOpacity="0.259" />
                                <stop offset="0.92" stopColor="#ff6e1d" stopOpacity="0.156" />
                                <stop offset="0.947" stopColor="#ff6e1d" stopOpacity="0.074" />
                                <stop offset="0.973" stopColor="#ff6e1d" stopOpacity="0.02" />
                                <stop offset="1" stopColor="#ff6e1d" stopOpacity="0" />
                              </linearGradient>
                              <linearGradient id="_r_d_-1-y" x2="0" y2="1">
                                <stop offset="0" stopColor="#fff" stopOpacity="0" />
                                <stop offset="0.027" stopColor="#fff" stopOpacity="0.02" />
                                <stop offset="0.053" stopColor="#fff" stopOpacity="0.074" />
                                <stop offset="0.08" stopColor="#fff" stopOpacity="0.156" />
                                <stop offset="0.107" stopColor="#fff" stopOpacity="0.259" />
                                <stop offset="0.133" stopColor="#fff" stopOpacity="0.376" />
                                <stop offset="0.16" stopColor="#fff" stopOpacity="0.5" />
                                <stop offset="0.187" stopColor="#fff" stopOpacity="0.624" />
                                <stop offset="0.213" stopColor="#fff" stopOpacity="0.741" />
                                <stop offset="0.24" stopColor="#fff" stopOpacity="0.844" />
                                <stop offset="0.267" stopColor="#fff" stopOpacity="0.926" />
                                <stop offset="0.293" stopColor="#fff" stopOpacity="0.98" />
                                <stop offset="0.32" stopColor="#fff" stopOpacity="1" />
                                <stop offset="0.68" stopColor="#fff" stopOpacity="1" />
                                <stop offset="0.707" stopColor="#fff" stopOpacity="0.98" />
                                <stop offset="0.733" stopColor="#fff" stopOpacity="0.926" />
                                <stop offset="0.76" stopColor="#fff" stopOpacity="0.844" />
                                <stop offset="0.787" stopColor="#fff" stopOpacity="0.741" />
                                <stop offset="0.813" stopColor="#fff" stopOpacity="0.624" />
                                <stop offset="0.84" stopColor="#fff" stopOpacity="0.5" />
                                <stop offset="0.867" stopColor="#fff" stopOpacity="0.376" />
                                <stop offset="0.893" stopColor="#fff" stopOpacity="0.259" />
                                <stop offset="0.92" stopColor="#fff" stopOpacity="0.156" />
                                <stop offset="0.947" stopColor="#fff" stopOpacity="0.074" />
                                <stop offset="0.973" stopColor="#fff" stopOpacity="0.02" />
                                <stop offset="1" stopColor="#fff" stopOpacity="0" />
                              </linearGradient>
                              <mask style={{ maskType: "alpha" } as CSSProperties} id="_r_d_-1-mask" maskUnits="userSpaceOnUse" x="-182.1" y="-182.1" width="364.2" height="364.2">
                                <rect x="-182.1" y="-182.1" width="364.2" height="364.2" fill="url(#_r_d_-1-y)" />
                              </mask>
                              <circle cx="-107.1" cy="-102.4" r="181.7" fill="url(#_r_d_-1-lobe)" />
                              <circle cx="107.1" cy="-102.4" r="181.7" fill="url(#_r_d_-1-lobe)" />
                              <g transform="translate(0 24.9) scale(1 0.746) rotate(45)">
                                <rect x="-182.1" y="-182.1" width="364.2" height="364.2" fill="url(#_r_d_-1-x)" mask="url(#_r_d_-1-mask)" />
                              </g>
                            </g>
                          </svg>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <div className={"rounded-4 flex w-[450px] items-center gap-4 \x62g-[#\x46CFBF8D9]/\x385 p-4 \x73hadow-xl"}>
                      <div className="flex-1">
                        <p className="text-base text-black">
                          <span className="relative inline-block min-w-[80px] text-base"><span className="invisible">​</span>Ask Lovable to build your landing page.<span className={"absolute top-1/2 ml-[2px] inline-block h-[1.4em] w-[2px] \x2dtranslate-y-1/\x32 \x62g-[#\x31F68DB] opacity-100"} aria-hidden="true" /></span>
                        </p>
                      </div>
                      <div className="flex size-10 items-center justify-center rounded-full bg-gray-900 text-gray-50">
                        <svg className="shrink-0 size-6" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" aria-hidden="true">
                          <path d="M11.2504 19.0005V6.8111L7.5307 10.5308C7.23781 10.8237 6.76305 10.8237 6.47016 10.5308C6.17727 10.2379 6.17726 9.76317 6.47016 9.47028L11.4702 4.47028L11.5844 4.37653C11.7067 4.295 11.8513 4.25055 12.0004 4.25055C12.1993 4.25055 12.3901 4.32962 12.5307 4.47028L17.5307 9.47028C17.8236 9.76317 17.8236 10.2379 17.5307 10.5308C17.2378 10.8237 16.7631 10.8237 16.4702 10.5308L12.7504 6.8111V19.0005C12.7504 19.4148 12.4146 19.7505 12.0004 19.7505C11.5862 19.7505 11.2504 19.4148 11.2504 19.0005Z" fill="currentColor" />
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <section style={{ "--visual-viewport-offset-top": "0px", "--visual-viewport-occluded-bottom": "0px" } as CSSProperties} aria-label="" tabIndex={-1} aria-live="polite" aria-relevant="additions text" aria-atomic="false" />
      <img style={{ pointerEvents: "none", height: "0px", width: "0px", position: "absolute", padding: "0px", margin: "0px", border: "0px", visibility: "hidden" }} height="0" width="0" aria-hidden="true" alt="" src="/site-assets/b32165b7b8469947.gif" />
      <div style={{ width: "0px", height: "0px", display: "none", visibility: "hidden" }} id="batBeacon930447510954">
        <img style={{ width: "0px", height: "0px", display: "none", visibility: "hidden" }} id="batBeacon185382541197" width="0" height="0" alt="" />
        <img style={{ width: "0px", height: "0px", display: "none", visibility: "hidden" }} id="batBeacon550313734702" width="0" height="0" alt="" />
        <img style={{ width: "0px", height: "0px", display: "none", visibility: "hidden" }} id="batBeacon948331333364" width="0" height="0" alt="" />
        <img style={{ width: "0px", height: "0px", display: "none", visibility: "hidden" }} id="batBeacon303223840025" width="0" height="0" alt="" />
        <img style={{ width: "0px", height: "0px", display: "none", visibility: "hidden" }} id="batBeacon413720344320" width="0" height="0" alt="" />
        <img style={{ width: "0px", height: "0px", display: "none", visibility: "hidden" }} id="batBeacon771566937236" width="0" height="0" alt="" />
        <img style={{ width: "0px", height: "0px", display: "none", visibility: "hidden" }} id="batBeacon445438986854" width="0" height="0" alt="" />
      </div>
    </>
  );
}

function ImportedSectionCookieBanner() {
  return (
    <section className={"x1pjcqnp \x62g-secondary-pulse [--surface-shadow-base:var(--bg-secondary)] [--surface-shadow-highlight:transparent] \x73hadow-floating-md [--shadow-surface-ring-spread:calc(var(--border-default)*2)] rounded-8 fixed z-[9500] flex flex-col gap-4 p-6 md:w-72 \x69nset-x-4 bottom-[calc(env(safe-area-inset-bottom,0px)+1rem)] md:left-auto md:right-4"} aria-label="Cookie banner">
      <div className={"text-sm \x6dax-md:\x74ext-center \x6dax-md:\x74ext-pretty"}>
        <span>We use cookies to enhance your development experience and keep your data secure. <a className="text-sm underline" href="/privacy">Privacy Policy</a> · <a className="text-sm underline" href="/cookie-policy">Cookie Policy</a></span>
      </div>
      <div className="flex flex-col gap-2.5">
        <div className={"flex gap-2.5 \x6dax-md:\x66lex-row \x6dd:\x66lex-col"}>
          <button className={"btn-primitive btn-chassis btn-hit-slop relative inline-flex h-8 px-2.5 py-1.5 typestyle-control-sm rounded-2 [&\x5fsvg[\x64ata-default-size]]:\x73ize-4 \x6dax-md:\x66lex-1 md:w-full"} style={{ color: "var(--fg-primary)", background: "transparent" }} type="button" data-button="" data-size="default">
            <span className="fx-layer fx-layer-fade fx-interaction fx-touch-hidden" style={{ zIndex: "-5", backgroundColor: "light-dark(oklch(0 0 0), oklch(1 0 0))", "--_resting": "0", "--_hover": "0.08", "--_pressed": "0.1", "--_dark-resting": "0", "--_dark-hover": "0.12", "--_dark-pressed": "0.16" } as CSSProperties} data-fx-layer="interaction" aria-hidden="true" />
            <span className="btn-content justify-center gap-1" data-button-content="">
              <span className="px-0.5" data-button-label="">Manage preferences</span>
            </span>
          </button>
          <button className={"btn-primitive btn-chassis btn-hit-slop relative inline-flex h-8 px-2.5 py-1.5 typestyle-control-sm rounded-2 [&\x5fsvg[\x64ata-default-size]]:\x73ize-4 \x6dax-md:\x66lex-1 \x6dd:\x6frder-first md:w-full"} style={{ color: "var(--fg-primary)", background: "var(--bg-translucent)" }} type="button" data-button="" data-size="default">
            <span className="fx-layer fx-layer-fade fx-hide-on-press" style={{ zIndex: "-6", boxShadow: "light-dark(oklch(0 0 0 / 0.04), oklch(0 0 0 / 0.12)) 0px 2px 2px -1px, light-dark(oklch(0 0 0 / 0.02), oklch(0 0 0 / 0.12)) 0px 4px 4px -2px" }} data-fx-layer="drop-shadow" aria-hidden="true" />
            <span className="fx-layer fx-layer-fade fx-interaction fx-touch-hidden" style={{ zIndex: "-5", backgroundColor: "light-dark(oklch(0 0 0), oklch(1 0 0))", "--_resting": "0", "--_hover": "0.04", "--_pressed": "0.06", "--_dark-resting": "0", "--_dark-hover": "0.08", "--_dark-pressed": "0.12" } as CSSProperties} data-fx-layer="interaction" aria-hidden="true" />
            <span className="fx-layer fx-layer-fade fx-hide-on-press" style={{ zIndex: "-4", boxShadow: "light-dark(oklch(1 0 0), transparent) 0px 2px 0px -1px inset, light-dark(oklch(1 0 0 / 0.8), transparent) 0px -2px 0px -1px inset" }} data-fx-layer="spotlights" aria-hidden="true" />
            <span className="fx-layer" style={{ zIndex: "-3", backgroundImage: "linear-gradient(light-dark(transparent, oklch(1 0 0 / 0.04)), light-dark(oklch(0 0 0 / 0.04), transparent))" } as CSSProperties} data-fx-layer="dome-overlay" aria-hidden="true" />
            <span className="fx-layer" style={{ zIndex: "-2", boxShadow: "inset 0 0 0 var(--border-default) light-dark(oklch(0 0 0 / 0.16), oklch(1 0 0 / 0.16))" }} data-fx-layer="rim" aria-hidden="true" />
            <span className="fx-layer fx-layer-fade fx-hide-on-press" style={{ zIndex: "-1", boxShadow: "light-dark(oklch(0 0 0 / 0.08), oklch(1 0 0 / 0.16)) 0px 0.5px 0px 0px inset, light-dark(oklch(0 0 0 / 0.16), oklch(1 0 0 / 0.04)) 0px -0.5px 0px 0px inset" }} data-fx-layer="secondary-spotlights" aria-hidden="true" />
            <span className="btn-content justify-center gap-1" data-button-content="">
              <span className="px-0.5" data-button-label="">OK</span>
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
