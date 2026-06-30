# Part5  Case 51

> 1. 訓練目標列表item右則的 新增評分/ 記錄新里程碑/ 年度能力評估時，系統強制要求填寫 5W1H（Who, What, When, Where, Why, How）欄位
>
> 5W1H 欄位有清晰的表單模板或引導提示
>
> Submit 點擊後重新系統validate一次，才允許操作，否則返回用戶提示（A模式）
>
> Break down for 6 fields to input, and make one more functions of AI checking for and limited this ai checking by config file to display in UI or not.
>
>
> mandate
>
> 文檔中提及的 mandate 是指強制要求填寫 5W1H, AI 檢查模式 還是 表單Form方式 
> 





## AI 檢查模式

運行用戶點擊 [Validate] 提交AI驗證是否遵從 5W1H（Who, What, When, Where, Why, How）規則:也就是說, 內容必須涉及到 什麼人, 什麼事情,什麼時間,原因,如何 等等的相關要素, 如何缺少,則返回提示,要求用戶填寫完整才可以提交.
 [Validate] 可以放在 提交(Submit )旁邊

 Submit 點擊後重新系統驗證一次，才允許操作，否則返回用戶提示

## 表單Form方式 

不采用 [AI 檢查模式], 使用原始方式

"Break down for 6 fields to input, and make one more functions of AI checking for and limited this ai checking by config file to display in UI or not."

也就是 增加 6個 colunn filed. 分別是 Who, What, When, Where, Why, How,  可以在placeholder 中做出提示

如何撤換 AI 檢查模式 或 表單Form方式, 需要在環境參數中, 特別配置 AI_FORM_VALIDATE_ENABLE 去實現.

