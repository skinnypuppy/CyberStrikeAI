/**
 * 国际化：复用仓库既有 web/static/i18n/*.json 词条，保持与后端/文档一致的键名。
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Spin } from '@douyinfe/semi-ui';

let latestT = () => '';

export const LANGUAGES = [
    { id: 'zh-CN', label: '简体中文' },
    { id: 'en-US', label: 'English' },
    { id: 'ru-RU', label: 'Русский' },
    { id: 'ar-SA', label: 'العربية' }
];

const STORAGE_KEY = 'csai_lang';
const DEFAULT_LANG = 'zh-CN';
const RESOURCE_PREFIX = '/static/i18n';
const cache = new Map();

export function detectLanguage() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored && LANGUAGES.some(item => item.id === stored)) return stored;
    } catch (error) { /* storage unavailable */ }
    const nav = String(navigator.language || '').toLowerCase();
    if (nav.startsWith('zh')) return 'zh-CN';
    if (nav.startsWith('ru')) return 'ru-RU';
    if (nav.startsWith('ar')) return 'ar-SA';
    if (nav.startsWith('en')) return 'en-US';
    return DEFAULT_LANG;
}

function loadResource(lang) {
    if (!cache.has(lang)) {
        const promise = fetch(`${RESOURCE_PREFIX}/${lang}.json`, { cache: 'no-cache' })
            .then(response => (response.ok ? response.json() : {}))
            .catch(() => ({}));
        cache.set(lang, promise);
        // Don't cache an empty/failed load — allow a later switch to retry.
        promise.then(resource => {
            if (!resource || Object.keys(resource).length === 0) cache.delete(lang);
        });
    }
    return cache.get(lang);
}

function lookup(resource, key) {
    if (!resource) return undefined;
    let node = resource;
    for (const part of String(key).split('.')) {
        if (node === null || typeof node !== 'object') return undefined;
        node = node[part];
    }
    return typeof node === 'string' ? node : undefined;
}

function interpolate(template, vars) {
    if (!vars) return template;
    return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name) => (vars[name] === undefined ? match : String(vars[name])));
}

const I18nContext = createContext({ lang: DEFAULT_LANG, t: key => key, ready: false, setLanguage: () => {} });

export function I18nProvider({ children }) {
    const [lang, setLang] = useState(detectLanguage);
    const [resources, setResources] = useState({});
    const [ready, setReady] = useState(false);
    const [reloadToken, setReloadToken] = useState(0);
    const loadedRef = useRef(false);

    useEffect(() => {
        let cancelled = false;
        setReady(false);
        Promise.all([loadResource(lang), loadResource(DEFAULT_LANG), loadResource('en-US')])
            .then(([current, fallback, english]) => {
                if (cancelled) return;
                setResources({ current, fallback, english });
                setReady(true);
                loadedRef.current = true;
            });
        document.documentElement.lang = lang;
        document.documentElement.dir = lang === 'ar-SA' ? 'rtl' : 'ltr';
        try { localStorage.setItem(STORAGE_KEY, lang); } catch (error) { /* ignore */ }
        return () => { cancelled = true; };
    }, [lang, reloadToken]);

    const t = useCallback((key, vars, fallback) => {
        if (!key) return fallback ?? '';
        const value = lookup(resources.current, key)
            ?? lookup(resources.fallback, key)
            ?? lookup(resources.english, key);
        if (value === undefined) return fallback ?? key;
        return interpolate(value, vars);
    }, [resources]);

    const setLanguage = useCallback(next => {
        if (!next) return;
        setReady(false);
        setLang(next);
        // Force a reload even if next === lang (e.g. the stored lang's resource
        // failed to load and needs a retry).
        setReloadToken(token => token + 1);
        window.dispatchEvent(new CustomEvent('csai:languagechange', { detail: { lang: next } }));
    }, []);

    const value = useMemo(() => ({ lang, t, ready, setLanguage }), [lang, t, ready, setLanguage]);
    latestT = t;
    if (!ready && !loadedRef.current) {
        return (
            <div className="cs-page-loading" role="status" aria-live="polite">
                <Spin size="large" />
            </div>
        );
    }
    return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
    return useContext(I18nContext);
}

export function useT() {
    return useContext(I18nContext).t;
}

export { latestT };
