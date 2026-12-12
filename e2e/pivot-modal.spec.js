import {inventory} from './catalog.js'
import {expect, selectControl, test} from './fixtures.js'

const openEditor = async (page, mode) => {
    const response = await page.goto(`/admin/resource/post-resource/post-form-page/${inventory().pivotPostIds[mode]}`)
    expect(response.status()).toBe(200)
    const selector = mode === 'cards' ? '.card:visible' : 'table:visible tbody tr'
    const entries = page.locator(`main [data-validation-field="categories"] ${selector}`, {hasText: 'E2E modal'})
    await expect(entries).toHaveCount(1)
    await expect(entries).toContainText('First attachment')
    return entries
}

const perform = async (page, action, button, status = 200) => {
    const [response] = await Promise.all([
        page.waitForResponse(response => response.url().includes(`/belongs-to-many-pivot/${action}/`)),
        button.click(),
    ])
    expect(response.status()).toBe(status)
}

const edit = (page, entry) => perform(page, 'form', entry.locator('a[href*="/belongs-to-many-pivot/form/"]'))

const attachAgain = async (page, status = 200) => {
    await perform(page, 'form', page.locator('main a[href*="/belongs-to-many-pivot/form/"]:not([href*="_key="])'))
    const modal = page.locator('.modal:visible')
    const control = selectControl(modal.locator('select[name="_key"]'))
    await control.click()
    await control.locator('input').fill('E2E modal')
    await page.locator('.ts-dropdown .option:visible', {hasText: 'E2E modal'}).click()
    await modal.locator('input[name="pivot_field"]').fill('Second attachment')
    await perform(page, 'store', modal.getByRole('button', {name: 'Save', exact: true}), status)
}

test('category names are text in the pivot table and the edit dialog', async ({page}) => {
    const row = await openEditor(page, 'table')
    await expect(row).toContainText('E2E modal <img')
    await expect(row.locator('img[src="x"]')).toHaveCount(0)

    await edit(page, row)
    const modal = page.locator('.modal:visible')
    await expect(modal).toContainText('E2E modal <img')
    await expect(modal.locator('img[src="x"]')).toHaveCount(0)
})

test('deduplication rejects a repeated category and keeps the original attachment', async ({page}) => {
    const attached = await openEditor(page, 'unique')
    await attachAgain(page, 409)
    await expect(page.locator('.toast-container .toast-item')).toContainText('already been taken')
    await page.reload()
    await expect(attached).toHaveCount(1)
    await expect(attached).toContainText('First attachment')
})

for (const mode of ['table', 'cards']) {
    test(`${mode}: add, edit and detach a second attachment without changing the first`, async ({page}) => {
        const attached = await openEditor(page, mode)
        const modal = page.locator('.modal:visible')
        await attachAgain(page)
        await expect(modal).toHaveCount(0)
        await expect(attached).toHaveCount(2)
        await expect(attached.filter({hasText: 'First attachment'})).toBeVisible()

        await edit(page, attached.filter({hasText: 'Second attachment'}))
        const input = modal.locator('input[name="pivot_field"]')
        await expect(input).toHaveValue('Second attachment')
        await input.fill('Edited attachment')
        await perform(page, 'update', modal.getByRole('button', {name: 'Save', exact: true}))
        await expect(modal).toHaveCount(0)

        const edited = attached.filter({hasText: 'Edited attachment'})
        await expect(edited).toBeVisible()
        await expect(edited).toContainText('E2E modal <img')
        await expect(edited.locator('img[src="x"]')).toHaveCount(0)
        await expect(attached.filter({hasText: 'First attachment'})).toBeVisible()
        await edited.locator('a[href*="/belongs-to-many-pivot/destroy/"]').click()
        await perform(page, 'destroy', modal.getByRole('button', {name: 'Delete', exact: true}))
        await expect(attached).toHaveCount(1)

        await page.reload()
        await expect(attached).toHaveCount(1)
        await expect(attached).toContainText('First attachment')
    })
}
