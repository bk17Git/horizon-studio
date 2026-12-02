struct EntryPointParams_std140_0
{
    @align(16) sharpness_0 : f32,
    @align(4) radiusPerDiagonal_0 : f32,
};

@binding(0) @group(0) var<uniform> entryPointParams_0 : EntryPointParams_std140_0;
@binding(1) @group(0) var entryPointParams_original_0 : texture_2d<f32>;

@binding(2) @group(0) var entryPointParams_output_0 : texture_storage_2d<rgba16float, write>;

fn is_outside_texture_0( gid_0 : vec2<u32>,  original_0 : texture_2d<f32>) -> bool
{
    var w_0 : f32;
    var h_0 : f32;
    {var dim = textureDimensions((original_0));((w_0)) = f32(dim.x);((h_0)) = f32(dim.y);};
    var _S1 : bool;
    if(f32(gid_0.x) >= w_0)
    {
        _S1 = true;
    }
    else
    {
        _S1 = f32(gid_0.y) >= h_0;
    }
    return _S1;
}

fn ci_blur_reach_0( sigma_0 : f32) -> i32
{
    if(sigma_0 <= 0.40000000596046448f)
    {
        return i32(1);
    }
    if(sigma_0 <= 0.69999998807907104f)
    {
        return i32(2);
    }
    if(sigma_0 <= 1.12000000476837158f)
    {
        return i32(3);
    }
    return i32(floor(3.0f * sigma_0 + 0.5f));
}

var<workgroup> weights_0 : array<f32, i32(65)>;

fn erf_0( x_0 : f32) -> f32
{
    var t_0 : f32 = 1.0f / (1.0f + 0.32759109139442444f * abs(x_0));
    return f32((i32(sign((x_0))))) * (1.0f - (0.25482958555221558f - 0.2844967246055603f * t_0 + 1.42141377925872803f * t_0 * t_0 - 1.45315206050872803f * t_0 * t_0 * t_0 + 1.06140542030334473f * t_0 * t_0 * t_0 * t_0) * t_0 * exp(- x_0 * x_0));
}

fn gaussian_pixel_weight_0( k_0 : i32,  sigma_1 : f32) -> f32
{
    var c_0 : f32 = 1.0f / (sigma_1 * sqrt(2.0f));
    var _S2 : f32 = f32(k_0);
    return 0.5f * (erf_0((_S2 + 0.5f) * c_0) - erf_0((_S2 - 0.5f) * c_0));
}

fn ci_gaussian_pixel_weight_0( k_1 : i32,  reach_0 : i32,  sigma_2 : f32) -> f32
{
    var inWindow_0 : f32 = erf_0((f32(reach_0) + 0.5f) / (sqrt(2.0f) * sigma_2));
    var weight_0 : f32 = gaussian_pixel_weight_0(k_1, sigma_2);
    if(sigma_2 <= 1.12000000476837158f)
    {
        return weight_0 + (1.0f - inWindow_0) / f32(i32(2) * reach_0 + i32(1));
    }
    else
    {
        return weight_0 / inWindow_0;
    }
}

fn fill_weights_0( localIndex_0 : u32,  reach_1 : i32,  radius_0 : f32)
{
    var _S3 : i32 = i32(localIndex_0);
    if(_S3 <= reach_1)
    {
        weights_0[localIndex_0] = ci_gaussian_pixel_weight_0(_S3, reach_1, radius_0);
    }
    return;
}

fn unpremultiplied_0( color_0 : vec4<f32>) -> vec3<f32>
{
    var _S4 : f32 = color_0.w;
    var _S5 : vec3<f32>;
    if(_S4 > 0.0f)
    {
        _S5 = color_0.xyz / vec3<f32>(_S4);
    }
    else
    {
        _S5 = vec3<f32>(0.0f);
    }
    return _S5;
}

fn srgb_to_linear_0( encoded_0 : vec3<f32>) -> vec3<f32>
{
    var magnitude_0 : vec3<f32> = abs(encoded_0);
    return vec3<f32>((vec3<i32>(sign((encoded_0))))) * select(pow((magnitude_0 + vec3<f32>(0.05499999970197678f)) / vec3<f32>(1.0549999475479126f), vec3<f32>(2.40000009536743164f)), magnitude_0 / vec3<f32>(12.92000007629394531f), magnitude_0 <= vec3<f32>(0.04044999927282333f));
}

fn premultiplied_srgb_to_linear_0( encoded_1 : vec4<f32>) -> vec4<f32>
{
    var _S6 : f32 = encoded_1.w;
    return vec4<f32>(vec3<f32>(_S6) * srgb_to_linear_0(unpremultiplied_0(encoded_1)), _S6);
}

var<workgroup> band_0 : array<vec3<f32>, i32(384)>;

fn fill_band_0( localIndex_1 : u32,  stripOrigin_0 : vec2<i32>,  reach_2 : i32,  original_1 : texture_2d<f32>,  lastTexel_0 : vec2<i32>)
{
    var i_0 : i32 = i32(localIndex_1);
    for(;;)
    {
        if(i_0 < (i32(256) + i32(2) * reach_2))
        {
        }
        else
        {
            break;
        }
        var _S7 : vec2<i32> = stripOrigin_0 + vec2<i32>(i_0 - reach_2, i32(0));
        var _S8 : vec3<f32> = vec3<f32>(0.0f);
        var dy_0 : i32 = - reach_2;
        var sum_0 : vec3<f32> = _S8;
        for(;;)
        {
            if(dy_0 <= reach_2)
            {
            }
            else
            {
                break;
            }
            var _S9 : vec3<i32> = vec3<i32>(vec3<u32>(vec2<u32>(clamp(_S7 + vec2<i32>(i32(0), dy_0), vec2<i32>(i32(0)), lastTexel_0)), u32(0)));
            var sum_1 : vec3<f32> = sum_0 + vec3<f32>(weights_0[abs(dy_0)]) * premultiplied_srgb_to_linear_0((textureLoad((original_1), ((_S9)).xy, ((_S9)).z))).xyz;
            dy_0 = dy_0 + i32(1);
            sum_0 = sum_1;
        }
        band_0[i_0] = sum_0;
        i_0 = i_0 + i32(256);
    }
    return;
}

fn blur_band_row_0( x_1 : i32,  reach_3 : i32) -> vec3<f32>
{
    var _S10 : vec3<f32> = vec3<f32>(0.0f);
    var dx_0 : i32 = - reach_3;
    var sum_2 : vec3<f32> = _S10;
    for(;;)
    {
        if(dx_0 <= reach_3)
        {
        }
        else
        {
            break;
        }
        var sum_3 : vec3<f32> = sum_2 + vec3<f32>(weights_0[abs(dx_0)]) * band_0[x_1 + reach_3 + dx_0];
        dx_0 = dx_0 + i32(1);
        sum_2 = sum_3;
    }
    return sum_2;
}

fn linear_to_srgb_0( linear_0 : vec3<f32>) -> vec3<f32>
{
    var magnitude_1 : vec3<f32> = abs(linear_0);
    return vec3<f32>((vec3<i32>(sign((linear_0))))) * select(vec3<f32>(1.0549999475479126f) * pow(magnitude_1, vec3<f32>(0.4166666567325592f)) - vec3<f32>(0.05499999970197678f), magnitude_1 * vec3<f32>(12.92000007629394531f), magnitude_1 <= vec3<f32>(0.00313080009073019f));
}

fn premultiplied_linear_to_srgb_0( linear_1 : vec4<f32>) -> vec4<f32>
{
    var _S11 : f32 = linear_1.w;
    return vec4<f32>(vec3<f32>(_S11) * linear_to_srgb_0(unpremultiplied_0(linear_1)), _S11);
}

@compute
@workgroup_size(256, 1, 1)
fn sharpen(@builtin(global_invocation_id) gid_1 : vec3<u32>, @builtin(local_invocation_index) localIndex_2 : u32, @builtin(workgroup_id) groupId_0 : vec3<u32>)
{
    var groupId_1 : vec2<u32> = groupId_0.xy;
    var gid_2 : vec2<u32> = gid_1.xy;
    var w_1 : u32;
    var h_1 : u32;
    {var dim = textureDimensions((entryPointParams_original_0));((w_1)) = dim.x;((h_1)) = dim.y;};
    var lastTexel_1 : vec2<i32> = vec2<i32>(i32(w_1), i32(h_1)) - vec2<i32>(i32(1));
    var radius_1 : f32 = entryPointParams_0.radiusPerDiagonal_0 * length(vec2<f32>(f32(w_1), f32(h_1)));
    var _S12 : i32 = min(ci_blur_reach_0(radius_1), i32(64));
    var stripOrigin_1 : vec2<i32> = vec2<i32>(i32(groupId_1.x * u32(256)), i32(groupId_1.y));
    fill_weights_0(localIndex_2, _S12, radius_1);
    workgroupBarrier();
    fill_band_0(localIndex_2, stripOrigin_1, _S12, entryPointParams_original_0, lastTexel_1);
    workgroupBarrier();
    if(is_outside_texture_0(gid_2, entryPointParams_original_0))
    {
        return;
    }
    var _S13 : vec3<i32> = vec3<i32>(vec3<u32>(gid_2, u32(0)));
    var center_0 : vec4<f32> = premultiplied_srgb_to_linear_0((textureLoad((entryPointParams_original_0), ((_S13)).xy, ((_S13)).z)));
    var _S14 : vec3<f32> = center_0.xyz;
    textureStore((entryPointParams_output_0), (gid_2), (premultiplied_linear_to_srgb_0(vec4<f32>(_S14 + vec3<f32>(entryPointParams_0.sharpness_0) * (_S14 - blur_band_row_0(i32(localIndex_2), _S12)), center_0.w))));
    return;
}

