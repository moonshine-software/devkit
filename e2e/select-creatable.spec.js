import {expect, selectControl, test} from './fixtures.js'

const creatable = (page, index) => page.getByRole('heading', {name: 'Creatable', exact: true}).first()
    .locator('xpath=ancestor::div[contains(concat(" ", normalize-space(@class), " "), " box ")][1]')
    .locator('select').nth(index)

const values = select => select.evaluate(el => [...el.selectedOptions].map(option => option.value).sort())

// The dropdown is redrawn with a delay: Enter before that would choose the option highlighted earlier.
const typeAndEnter = async (page, value, message) => {
    await page.keyboard.type(value)
    await expect(page.locator('.ts-dropdown:visible')).toContainText(message)
    await page.keyboard.press('Enter')
}

test.beforeEach(async ({page}) => {
    await page.goto('/admin/page/selects', {waitUntil: 'domcontentloaded'})
})

test('a value that is not in the list is created and chosen', async ({page}) => {
    const select = creatable(page, 0)
    await selectControl(select).click()

    await typeAndEnter(page, 'Serbia', 'Press Enter to add Serbia')

    await expect(selectControl(select).locator('.item', {hasText: 'Serbia'})).toBeVisible()
    await expect.poll(() => values(select)).toEqual(['3', 'Serbia'])
})

test('only a value that matches the filter is created', async ({page}) => {
    const select = creatable(page, 1)
    await selectControl(select).click()

    await typeAndEnter(page, 'Serbia', 'Only values matching specific conditions can be added')
    expect(await values(select)).toEqual(['3'])

    await page.keyboard.press('ControlOrMeta+A')
    await typeAndEnter(page, '381', 'Press Enter to add 381')
    await expect.poll(() => values(select)).toEqual(['3', '381'])
})
