import React, { useState } from "react";
import { Link } from "react-router-dom";
import "../css/EntryPage.css";

const sites = [
  {
    key: "cinema",
    name: "Vinayak Cinematography",
    kicker: "THE ART OF STORYTELLING",
    tagline: "Every frame tells a story.",
    description:
      "Capturing moments. Creating memories that last forever.",
    logo: "/images/vinayak logo.png",
    path: "/vinayak-cinematography",
    button: "Explore Cinematography",
    underDevelopment: true,
  },
  {
    key: "vani",
    name: "Shree Vani Jagat",
    kicker: "TRADITION · FAMILY · COMMUNITY",
    tagline: "Rooted in tradition. United by heart.",
    description:
      "Celebrating culture, connections and meaningful moments.",
    logo: "/images/Logo.png",
    path: "/shree-vani",
    button: "Explore Shree Vani",
    underDevelopment: false,
  },
];

export default function EntryPage() {

  const [developmentSite, setDevelopmentSite] = useState(null);

  const closeDevelopmentPopup = () => {
    setDevelopmentSite(null);
  };

  return (
    <main className="entry-page">

      <div className="entry-topline">
        <span className="entry-topline-dot" />
        TWO WORLDS · ONE BEAUTIFUL JOURNEY
      </div>

      <div className="entry-grid">

        {sites.map((site) => (
          <section
            className={`entry-panel entry-panel--${site.key}`}
            key={site.key}
          >

            <div
              className="entry-orbit entry-orbit--one"
              aria-hidden="true"
            />

            <div
              className="entry-orbit entry-orbit--two"
              aria-hidden="true"
            />

            <div className="entry-panel-content">

              <span className="entry-kicker">
                {site.kicker}
              </span>

              <div className="entry-logo-wrap">
                <img
                  src={site.logo}
                  alt={`${site.name} logo`}
                  className="entry-logo"
                />
              </div>

              <div className="entry-copy">

                <h1>{site.name}</h1>

                <p className="entry-tagline">
                  {site.tagline}
                </p>

                <p className="entry-description">
                  {site.description}
                </p>

              </div>

              {/* Check website development status */}

              {site.underDevelopment ? (

                <button
                  type="button"
                  className="entry-button"
                  onClick={() => setDevelopmentSite(site)}
                >
                  <span>{site.button}</span>
                  <span aria-hidden="true">↗</span>
                </button>

              ) : (

                <Link
                  className="entry-button"
                  to={site.path}
                >
                  <span>{site.button}</span>
                  <span aria-hidden="true">↗</span>
                </Link>

              )}

            </div>

            <span className="entry-bottom-label">
              DISCOVER YOUR EXPERIENCE{" "}
              <span aria-hidden="true">✦</span>
            </span>

          </section>
        ))}

      </div>

      {/* Development Phase Popup */}

      {developmentSite && (

        <div
          className="development-overlay"
          onClick={closeDevelopmentPopup}
        >

          <div
            className="development-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="development-title"
            onClick={(event) => event.stopPropagation()}
          >

            <button
              type="button"
              className="development-close-icon"
              onClick={closeDevelopmentPopup}
              aria-label="Close popup"
            >
              ×
            </button>

            <div className="development-icon">
              🚧
            </div>

            <h2 id="development-title">
              Coming Soon!
            </h2>

            <h3>
              {developmentSite.name}
            </h3>

            <p>
              Our website is currently in the development phase.
            </p>

            <p className="development-description">
              We are working on creating a beautiful
              experience for you. Stay tuned!
            </p>

            <div className="development-contact">
              <p className="development-contact-label">
                For any queries, please contact:
              </p>
              <a
                href="tel:+917669990006"
                className="development-contact-number"
              >
                📞 +91 76699 90006
              </a>
            </div>

            <button
              type="button"
              className="development-close-button"
              onClick={closeDevelopmentPopup}
            >
              Close
            </button>

          </div>

        </div>

      )}

    </main>
  );
}