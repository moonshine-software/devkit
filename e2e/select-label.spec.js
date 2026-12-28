import {devices} from '@playwright/test'
import {chooseOption, expect, selectCombobox, selectControl, test} from './fixtures.js'

const {defaultBrowserType, ...phone} = devices['Pixel 7']

const box = (page, title) => page.getByRole('heading', {name: title, exact: true}).first()
    .locator('xpath=ancestor::div[contains(concat(" ", normalize-space(@class), " "), " box ")][1]')

const labelOf = select => select.locator('xpath=ancestor::*[contains(@class, "form-group")][1]').locator('label').first()

for (const [device, use, press] of [['desktop', {}, 'click'], ['mobile', phone, 'tap']]) {
    test.describe(device, () => {
        test.use(use)

        test('a press on the field label opens the dropdown instead of the hidden native select', async ({page}) => {
            await page.goto('/admin/page/selects', {waitUntil: 'domcontentloaded'})
            const select = box(page, 'Default').locator('select').first()
            await expect(selectCombobox(select)).toHaveAttribute('aria-expanded', 'false')
            await select.evaluate(el => el.addEventListener('click', () => { el.dataset.nativeClicked = 'true' }))

            await labelOf(select)[press]()

            await expect(selectCombobox(select)).toHaveAttribute('aria-expanded', 'true')
            await expect(select).not.toBeFocused()
            await expect(select).not.toHaveAttribute('data-native-clicked')
        })
    })
}

test.describe('touch screen', () => {
    test.use(phone)

    // Revealed on hover, the button makes iOS spend the first tap on it, and the dropdown does not open.
    test('the clear button of a filled select does not wait for hover', async ({page}) => {
        await page.goto('/admin/page/selects', {waitUntil: 'domcontentloaded'})
        const select = page.locator('main form[data-component="reset-form"] select')
        const clear = selectControl(select).locator('.clear-button')

        await expect(select).not.toHaveValue('')
        await expect(clear).toHaveCSS('opacity', '1')
        await clear.tap()
        await expect(select).toHaveValue('')
        await expect(clear).toBeHidden()
    })
})

test('the dropdown is announced with the label of its field', async ({page}) => {
    await page.goto('/admin/page/selects', {waitUntil: 'domcontentloaded'})
    const select = box(page, 'Default').locator('select').first()

    await expect(selectCombobox(select)).toHaveAccessibleName((await labelOf(select).innerText()).trim())
})

test('the clear button is gone once there is nothing to clear', async ({page}) => {
    await page.goto('/admin/page/selects', {waitUntil: 'domcontentloaded'})
    const select = page.locator('main form[data-component="reset-form"] select')
    const clear = selectControl(select).locator('.clear-button')

    await selectControl(select).hover()
    await expect(clear).toHaveCSS('opacity', '1')
    await clear.click()
    await expect(select).toHaveValue('')

    await selectControl(select).hover()
    await expect(clear).toBeHidden()

    await chooseOption(page, select, '1')
    await selectControl(select).hover()
    await expect(clear).toHaveCSS('opacity', '1')
})
