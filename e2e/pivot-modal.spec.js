import {inventory} from './catalog.js'
import {expect, test} from './fixtures.js'

const rows = page => page.locator('main table:visible tbody tr', {hasText: 'E2E modal'})

const perform = async (page, action, button) => {
    const [response] = await Promise.all([
        page.waitForResponse(response => response.url().includes(`/belongs-to-many-pivot/${action}/`)),
        button.click(),
    ])
    expect(response.status()).toBe(200)
}

const edit = (page, row) => perform(page, 'form', row.locator('a[href*="/belongs-to-many-pivot/form/"]'))

test.beforeEach(async ({page}) => {
    await page.goto(`/admin/resource/post-resource/post-form-page/${inventory().pivotModalPostId}`)
    await expect(rows(page)).toHaveCount(2)
})

test('category names are text in the pivot table and the edit dialog', async ({page}) => {
    const row = rows(page).first()
    await expect(row).toContainText('E2E modal <img')
    await expect(row.locator('img[src="x"]')).toHaveCount(0)

    await edit(page, row)
    const modal = page.locator('.modal:visible')
    await expect(modal).toContainText('E2E modal <img')
    await expect(modal.locator('img[src="x"]')).toHaveCount(0)
})

test('editing and detaching a repeated category affects only the selected attachment', async ({page}) => {
    const attached = rows(page)
    const modal = page.locator('.modal:visible')
    await edit(page, attached.filter({hasText: 'Second attachment'}))
    const input = modal.locator('input[name="pivot_field"]')
    await expect(input).toHaveValue('Second attachment')
    await input.fill('Edited attachment')
    await perform(page, 'update', modal.getByRole('button', {name: 'Save', exact: true}))

    const edited = attached.filter({hasText: 'Edited attachment'})
    await expect(edited).toBeVisible()
    await expect(attached.filter({hasText: 'First attachment'})).toBeVisible()
    await edited.locator('a[href*="/belongs-to-many-pivot/destroy/"]').click()
    await perform(page, 'destroy', modal.getByRole('button', {name: 'Delete', exact: true}))
    await expect(attached).toHaveCount(1)

    await page.reload()
    await expect(attached).toHaveCount(1)
    await expect(attached).toContainText('First attachment')
})
