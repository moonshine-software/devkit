import {resourcePage} from './catalog.js'
import {expect, listTable, test} from './fixtures.js'

// MoonShineUserResource declares search(); the seeded database has a single admin named "Admin".
const RESOURCE = 'moon-shine-user'
const NO_MATCH = 'no-such-admin'

const searchForm = page => page.locator('form.search-form:visible')
const searchInput = page => searchForm(page).locator('input[type="search"]')
const clearButton = page => searchForm(page).locator('.search-form-clear')
const adminRows = page => listTable(page, RESOURCE).locator(':scope > tbody > tr[data-row-key]')

const openAdmins = async page => {
    await page.goto(resourcePage(RESOURCE, 'index-page'))
    await expect(adminRows(page)).toHaveCount(1)
    await expect(adminRows(page).first()).toContainText('Admin')
}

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
        clearButton(page).click(),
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

    await clearButton(page).click()

    await expect(searchInput(page)).toHaveValue('')
    await expect(clearButton(page)).toBeHidden()
    // Give a wrongly triggered submit time to start before checking that none happened.
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => window.__searchE2eMarker)).toBe(true)
    expect(new URL(page.url()).searchParams.has('search')).toBe(false)
    await expect(adminRows(page)).toHaveCount(1)
})
