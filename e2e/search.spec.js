import {devices} from '@playwright/test'
import {resourcePage} from './catalog.js'
import {expect, listTable, test} from './fixtures.js'

// MoonShineUserResource declares search(); the seeded database has a single admin named "Admin".
const RESOURCE = 'moon-shine-user'
const NO_MATCH = 'no-such-admin'

// The layout renders separate desktop and mobile search forms; only one of them is visible.
const searchForm = page => page.locator('form.search-form:visible')
const searchInput = page => searchForm(page).locator('input[type="search"]')
const clearButton = page => searchForm(page).locator('.search-form-clear')
const adminRows = page => listTable(page, RESOURCE).locator(':scope > tbody > tr[data-row-key]')

const openAdmins = async page => {
    await page.goto(resourcePage(RESOURCE, 'index-page'))
    await expect(adminRows(page)).toHaveCount(1)
    await expect(adminRows(page).first()).toContainText('Admin')
}

// The browser's own search cancel button is hidden by MoonShine's CSS, so the clear button is the only way to clear.
const pressClear = (page, touch) => touch ? clearButton(page).tap() : clearButton(page).click()

const scenarios = touch => {
    test('the clear button resets an active search and shows the full list again', async ({page}) => {
        await openAdmins(page)

        await searchInput(page).fill(NO_MATCH)
        await Promise.all([
            page.waitForURL(url => url.searchParams.get('search') === NO_MATCH),
            searchInput(page).press('Enter'),
        ])
        await expect(page.locator('main')).toContainText('Records not found')
        await expect(searchInput(page)).toHaveValue(NO_MATCH)
        await expect(clearButton(page)).toBeVisible()

        await Promise.all([
            page.waitForURL(url => !url.searchParams.get('search')),
            pressClear(page, touch),
        ])

        await expect(searchInput(page)).toHaveValue('')
        await expect(clearButton(page)).toBeHidden()
        await expect(adminRows(page)).toHaveCount(1)
        await expect(adminRows(page).first()).toContainText('Admin')
    })

    test('the clear button only empties an unsubmitted search without reloading the page', async ({page}) => {
        await openAdmins(page)

        // A navigation would drop this marker.
        await page.evaluate(() => {
            window.__searchE2eMarker = true
        })

        await searchInput(page).pressSequentially(NO_MATCH)
        await expect(clearButton(page)).toBeVisible()

        await pressClear(page, touch)

        await expect(searchInput(page)).toHaveValue('')
        await expect(clearButton(page)).toBeHidden()
        // Give a wrongly triggered submit time to start before checking that none happened.
        await page.waitForTimeout(500)
        expect(await page.evaluate(() => window.__searchE2eMarker)).toBe(true)
        expect(new URL(page.url()).searchParams.has('search')).toBe(false)
        await expect(adminRows(page)).toHaveCount(1)
    })
}

test.describe('desktop', () => scenarios(false))

test.describe('mobile', () => {
    // Touch, mobile user agent and viewport of a phone, in the Chromium browser used by the suite.
    const {defaultBrowserType, ...phone} = devices['Pixel 7']
    test.use(phone)

    // Mobile browsers do not fire the `search` event for the browser's own cancel button. MoonShine hides that button,
    // so the clear button covered above is the only clear control. getComputedStyle() cannot read the cancel button
    // because it lives in the input's user-agent shadow root, so its style is read through the DevTools protocol.
    test('the browser search cancel button stays hidden', async ({page}) => {
        await openAdmins(page)
        await searchInput(page).fill(NO_MATCH)

        const cdp = await page.context().newCDPSession(page)
        await cdp.send('DOM.enable')
        await cdp.send('CSS.enable')
        const {root} = await cdp.send('DOM.getDocument', {depth: -1, pierce: true})
        const cancelButtons = []
        const collect = node => {
            const attributes = node.attributes ?? []
            for (let i = 0; i < attributes.length; i += 2) {
                if (attributes[i] === 'pseudo' && attributes[i + 1] === '-webkit-search-cancel-button') {
                    cancelButtons.push(node.nodeId)
                }
            }
            for (const child of [...(node.children ?? []), ...(node.shadowRoots ?? [])]) {
                collect(child)
            }
        }
        collect(root)

        expect(cancelButtons.length).toBeGreaterThan(0)
        for (const nodeId of cancelButtons) {
            const {computedStyle} = await cdp.send('CSS.getComputedStyleForNode', {nodeId})
            expect(computedStyle.find(property => property.name === 'display').value).toBe('none')
        }
    })

    scenarios(true)
})
