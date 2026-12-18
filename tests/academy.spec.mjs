import {test, expect} from '@playwright/test'
test.setTimeout(120000)
test('cambio de fecha sin duplicado y protección al pausar',async({page})=>{
const click=name=>page.getByRole('button',{name,exact:true}).filter({visible:true}).first().click()
await page.goto('./')
await click('Mis objetivos')
const year=new Date().getFullYear()+1
for(const day of ['21','22']){
await click('Calendario de academia')
await page.locator('textarea').fill('Tema A; 40 páginas; '+day+'/01/'+year)
await click('Revisar calendario')
await expect(page.locator('dialog')).toContainText(year+'-01-'+day)
await click('Guardar y aplicar plan')
await expect(page.locator('dialog')).toHaveCount(0)
}
await expect(page.locator('article')).toHaveCount(1)
await click('Universidad')
await click('Editar área')
await page.locator('[name=status]').selectOption('Pausada')
await click('Guardar')
await expect(page.getByRole('alert')).toContainText('pendientes')
await page.locator('[name=move]').selectOption({label:'Oposiciones'})
await click('Guardar')
await click('Confirmar')
await expect(page.locator('dialog')).toHaveCount(0)
await click('Oposiciones')
await expect(page.locator('article')).toHaveCount(1)
})
