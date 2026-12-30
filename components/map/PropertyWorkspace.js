import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Modal } from "reactstrap";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { textFormat } from "@common/formatText";
import MapView from "@components/property-for-sale/map-view";
import PropertyHeader from "@components/property-details/header";
import PropertyHighlights from "@components/property-details/property-highlights";
import Amenities from "@components/property-details/aminities";
import PropertySocialShare from "@components/home/share-property/PropertySocialShare";
import { fetchMapProperties, fetchMapPropertyDetails } from "./propertyMapData";
import { propertyUrl, location, configuration, price, area, propertyPlaces } from "./propertyPresentation.mjs";
import styles from "./PropertyWorkspace.module.scss";

const imageUrl = path => path ? (/^https?:\/\//i.test(path) ? path : process.env.NEXT_PUBLIC_API_URL + path) : "/default_image_dreams.png";
function PropertyPhoto({ item, type }) {
  const [index, setIndex] = useState(0);
  const photos = [...new Set([item.cover_image?.url, ...(item.images || []).map(i => i?.url)].filter(Boolean))];
  const activeIndex = index % Math.max(photos.length, 1);
  const status = type === "sale" && textFormat(item.property_construction_status);
  return (
    <div className={styles.photo}>
      <img src={imageUrl(photos[activeIndex])} alt={item.title || "Property photo"} />
      {(status || item.badge) && (
        <div className={styles.badges}>
          {status && <span>{status}</span>}
          {item.badge && item.badge !== status && <span>{item.badge}</span>}
        </div>
      )}
      {photos.length > 1 && <>
        <button type="button" aria-label="Previous photo" onClick={() => setIndex((activeIndex + photos.length - 1) % photos.length)}><ChevronLeft size={18} /></button>
        <button type="button" aria-label="Next photo" onClick={() => setIndex((activeIndex + 1) % photos.length)}><ChevronRight size={18} /></button>
        <span className={styles.counter} aria-live="polite">{activeIndex + 1}/{photos.length}</span>
      </>}
    </div>
  );
}

function Details({ item, type, close, toggleCta, loading, unavailable }) {
  const [share, setShare] = useState(false);
  const amenities = [...new Map((item.amenities || []).filter(a => a?.title).map(a => [a.title, a])).values()];
  const summary = [
    [type === "rent" ? "Monthly rent" : "Sale amount", price(item, type, true)],
    ["Property type", configuration(item)],
    ["Area", area(item, type)],
  ].filter(([, value]) => value);
  return (
    <section className={styles.detail} aria-label="Selected property">
      <header>
        <h2 id="map-property-heading">Property details</h2>
        <button type="button" className={styles.close} aria-label="Close property details" onClick={close}><X size={20} /></button>
      </header>
      <div className={styles.body}>
        <PropertyPhoto item={item} type={type} />
        <h3 className={styles.name}>{item.title}</h3>
        {(item.address || location(item)) && <p className={styles.address}>{item.address || location(item)}</p>}
        <PropertyHeader compact propertyInfo={item} type={type} toogleSharePopup={propertyUrl(item, type) ? setShare : undefined} />
        <PropertySocialShare modal={share} toggle={() => setShare(false)} propertyUrl={propertyUrl(item, type)} />
        {summary.length > 0 && <dl className={styles.summary}>
          {summary.map(([label, value]) => <div key={label} data-price={label === "Monthly rent" || label === "Sale amount"}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>}
        {item.price_negotiable && <p className={styles.address}>Price negotiable</p>}
        {item.property_text && <p className={styles.address}>{item.property_text}</p>}
        {item.available_from && <p className={styles.availability}>
          {type === "rent" ? "Available from" : "Possession date"}: {item.available_from}
        </p>}
        {type === "rent" && item.deposit_term && <p className={styles.availability}>Deposit terms: {item.deposit_term}</p>}
        <div className={styles.highlights}>
          <PropertyHighlights propertyInfo={item} type={type} />
          {amenities.length > 0 && <Amenities propertyInfo={{ ...item, amenities }} />}
        </div>
        {loading && <p role="status">Loading property details…</p>}
        {unavailable && <p role="status">Some property details could not be loaded. View the full property to learn more.</p>}
      </div>
      <footer>
        <button className="theme-button theme-primary-btn" type="button" onClick={() => toggleCta(type, item.id, item.title, item.property_type?.title || "")}>Get in touch</button>
        {propertyUrl(item, type) && <Link href={propertyUrl(item, type)}>View full property</Link>}
      </footer>
    </section>
  );
}

function CompactCard({ item, type, selected, onSelect, onDetails, toggleCta }) {
  const secondary = [item.developer?.title && `By ${item.developer.title}`, location(item)].filter(Boolean).join(" · ");
  const specs = [configuration(item), area(item, type)].filter(Boolean).join(" · ");
  return (
    <article className={styles.card} data-property-id={item.id} data-selected={selected}>
      <button type="button" className={styles.selectCard} aria-pressed={selected} onClick={onSelect}>
        <span className={styles.thumbnail}>
          <img src={imageUrl(item.cover_image?.url)} alt="" loading="lazy" />
        </span>
        <span className={styles.copy}>
          <span className={styles.cardName}>{item.title}</span>
          {secondary && <span className={styles.secondary}>{secondary}</span>}
          {price(item, type) && <span className={styles.price}>{price(item, type)}</span>}
          {specs && <span className={styles.specs}>{specs}</span>}
        </span>
      </button>
      <div className={styles.cardActions}>
        {onDetails && <button type="button" onClick={onDetails}>Details</button>}
        {propertyUrl(item, type) && <Link href={propertyUrl(item, type)}>View property</Link>}
        <button type="button" onClick={() => toggleCta(type, item.id, item.title, item.property_type?.title || "")}>Get in touch</button>
      </div>
    </article>
  );
}

export default function PropertyWorkspace({ type, items, mapData, mapFilterKey, dataFilterKey, loading, error, total, toggleCta, visible, children, pagination, activePage }) {
  const [selection, setSelection] = useState();
  const [focusRequest, setFocusRequest] = useState(null);
  const [compact, setCompact] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const list = useRef(null);
  const workspace = useRef(null);
  const preview = useRef(null);
  const pageKey = useRef(null);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1199px)");
    const resize = () => setCompact(media.matches);
    resize();
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);

  useEffect(() => {
    if (!visible || !workspace.current) return;
    const node = workspace.current;
    const header = document.querySelector(".header-wrapper");
    const toolbar = node.closest(".property-map-page")?.querySelector(".property-listing-toolbar");
    const resize = () => {
      const top = node.getBoundingClientRect().top + window.scrollY;
      const headerHeight = header?.offsetHeight || 0;
      // On a phone in landscape, 480px would be taller than the screen.
      const minimum = compact ? Math.min(480, window.innerHeight - headerHeight) : 480;
      node.style.setProperty("--header-height", `${headerHeight}px`);
      node.style.setProperty("--workspace-height", `${Math.max(minimum, window.innerHeight - top)}px`);
    };
    resize();
    const observer = new ResizeObserver(resize);
    if (toolbar) observer.observe(toolbar);
    window.addEventListener("resize", resize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, [visible, compact]);

  const [mapResult, setMapResult] = useState(null);
  const [remoteDetail, setRemoteDetail] = useState(null);
  const result = mapResult?.key === mapFilterKey ? mapResult : null;
  const pageItems = dataFilterKey === mapFilterKey ? items : [];
  const selected = selection?.key === mapFilterKey ? selection.id : undefined;
  const allResultsOnPage = !loading && !error && dataFilterKey === mapFilterKey && total === items.length;

  useEffect(() => {
    if (!visible || result || allResultsOnPage || dataFilterKey !== mapFilterKey || loading || error) return;
    let active = true;
    fetchMapProperties(type, JSON.parse(mapFilterKey), () => active).then(
      records => { if (active) setMapResult({ key: mapFilterKey, records }); },
      () => { if (active) setMapResult({ key: mapFilterKey, failed: true }); },
    );
    return () => { active = false; };
  }, [visible, type, mapFilterKey, dataFilterKey, loading, result, error, allResultsOnPage]);

  const records = allResultsOnPage ? items : result?.records;
  const allPlaces = useMemo(() => records && propertyPlaces(records, type), [records, type]);
  const pagePlaces = useMemo(() => dataFilterKey === mapFilterKey && Array.isArray(mapData) ? mapData : [],
    [mapData, dataFilterKey, mapFilterKey]);
  const places = allPlaces || pagePlaces;

  const selectedRecord = records?.find(item => item.id === selected);
  const listed = pageItems.find(item => item.id === selected);
  const remote = remoteDetail?.key === mapFilterKey && remoteDetail.id === selected ? remoteDetail : null;
  useEffect(() => {
    if (!visible || listed || !selectedRecord || remote) return;
    let active = true;
    fetchMapPropertyDetails(type, selectedRecord.id).then(
      item => { if (active) setRemoteDetail({ key: mapFilterKey, id: selectedRecord.id, item, failed: !item }); },
      () => { if (active) setRemoteDetail({ key: mapFilterKey, id: selectedRecord.id, failed: true }); },
    );
    return () => { active = false; };
  }, [visible, listed, selectedRecord, type, remote, mapFilterKey]);

  const current = selected === undefined ? (!compact && pageItems[0]) :
    listed || (selectedRecord && (remote?.item || selectedRecord));
  const displayedItems = current && !pageItems.some(item => item.id === current.id) ? [current, ...pageItems] : pageItems;
  const detailLoading = !!selectedRecord && !listed && !remote;

  useEffect(() => {
    if (!visible || loading || dataFilterKey !== mapFilterKey) return;
    const key = `${mapFilterKey}:${activePage}`;
    if (pageKey.current !== key && list.current) {
      list.current.scrollTop = 0;
      pageKey.current = key;
    }
  }, [visible, loading, dataFilterKey, mapFilterKey, activePage]);

  useEffect(() => {
    if (selected != null && !current && !loading && (result || allResultsOnPage)) setSelection(undefined);
  }, [selected, current, loading, result, allResultsOnPage]);

  useEffect(() => {
    if (selected == null || !list.current?.clientHeight) return;
    const card = Array.from(list.current.children).find(node => node.dataset.propertyId === String(selected));
    if (!card) return;
    const top = card.offsetTop;
    const bottom = top + card.offsetHeight;
    if (top < list.current.scrollTop) list.current.scrollTop = top;
    else if (bottom > list.current.scrollTop + list.current.clientHeight) list.current.scrollTop = bottom - list.current.clientHeight;
  }, [selected, current?.id, showResults]);

  // After a card is tapped on a small screen, bring the whole map into view.
  useEffect(() => {
    if (!focusRequest || !compact || !workspace.current) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (preview.current?.offsetParent) preview.current.focus({ preventScroll: true });
    workspace.current.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
  }, [focusRequest]);

  function selectProperty(id, focus = true) {
    const item = pageItems.find(property => property.id === id);
    if (item) setRemoteDetail({ key: mapFilterKey, id, item });
    setSelection({ key: mapFilterKey, id });
    setFocusRequest(focus ? { id } : null);
    setDetailsOpen(!focus);
    if (focus) setShowResults(false);
  }

  if (!visible) return <>{children}{pagination}</>;
  const close = () => {
    setSelection({ key: mapFilterKey, id: null });
    setFocusRequest(null);
  };
  const closeDetails = () => setDetailsOpen(false);
  const openDetails = () => setDetailsOpen(true);
  const activeFocus = selected != null && selected === focusRequest?.id ? focusRequest : null;
  const locationMissing = activeFocus && current && !propertyPlaces([current], type).length;
  const details = current && <Details key={`${type}:${current.id}`} item={current} type={type} close={compact ? closeDetails : close} toggleCta={toggleCta} loading={detailLoading} unavailable={remote?.failed} />;

  return <>
    <div className={styles.switcher}>
      <button type="button" aria-pressed={!showResults} onClick={() => setShowResults(false)}>Map</button>
      <button type="button" aria-pressed={showResults} onClick={() => setShowResults(true)}>Results ({total})</button>
    </div>
    <div className={styles.workspace} ref={workspace} data-open={!!current} data-results={showResults}>
      <div className={styles.map}>
        <div className={styles.mapCanvas}>
          {(locationMissing || !allResultsOnPage && (!result || result.failed) || error) && <div className={styles.mapStatus} role="status">
            {locationMissing ? "Map location is not available for this property." : error ? "Property results could not load." : result?.failed ? "Showing pins for this results page. All map results could not load." : loading ? "Updating map…" : "Loading all map results…"}
          </div>}
          <MapView fitResults={!!records} initialCenter={pagePlaces[0]} mapData={places} selectedId={current?.id}
            focusRequest={activeFocus} compact={compact}
            onSelect={id => selectProperty(id, false)} />
        </div>
        {compact && current && <section className={styles.preview} ref={preview} tabIndex={-1} aria-label="Selected property">
          <CompactCard item={current} type={type} onSelect={openDetails} onDetails={openDetails} toggleCta={toggleCta} />
          <button type="button" className={styles.close} aria-label="Clear selected property" onClick={close}><X size={20} /></button>
        </section>}
      </div>
      <section className={styles.results} aria-label="Property results">
        <header>
          <h2>Properties for {type}</h2>
          <span role="status">{loading || (!error && dataFilterKey !== mapFilterKey) ? "Updating…" : error && dataFilterKey !== mapFilterKey ? "Results unavailable" : total + (total === 1 ? " property found" : " properties found")}</span>
        </header>
        <div className={styles.list} ref={list} aria-busy={loading}>
          {displayedItems.map(item => <CompactCard key={item.id} item={item} type={type}
            selected={current?.id === item.id} onSelect={() => selectProperty(item.id)}
            onDetails={compact && current?.id === item.id ? openDetails : undefined} toggleCta={toggleCta} />)}
          {error && <p role="alert">Properties could not be loaded. Please try again.</p>}
          {!error && !loading && !pageItems.length && <p>No properties found</p>}
          {loading && !pageItems.length && <p role="status">Loading properties…</p>}
          {!loading && pagination}
        </div>
      </section>
      {compact ? <Modal isOpen={detailsOpen && !!current} toggle={closeDetails} fade={false} className={styles.drawer} labelledBy="map-property-heading">
        {details}
      </Modal> : details}
    </div>
  </>;
}
